-- ============================================================================
-- SlotSync: College Venue & Classroom Booking System
-- File: db/views.sql
-- Database: PostgreSQL 16 (Timezone: IST / Asia/Kolkata)
-- Owner: Member D
-- ============================================================================

SET TIME ZONE 'Asia/Kolkata';

-- ============================================================================
-- 1. v_live_availability
-- Purpose: Shows every venue's current real-time status (AVAILABLE, OCCUPIED,
--          or UNDER_MAINTENANCE), active booking details if currently occupied,
--          and when the next upcoming approved booking starts.
-- Access: club_role, faculty_role, admin_role
-- ============================================================================
CREATE OR REPLACE VIEW v_live_availability AS
SELECT
    v.venue_id,
    v.venue_name,
    v.venue_type,
    v.capacity,
    v.location,
    v.availability_status AS maintenance_status,
    dc.name AS managed_by_department,
    CASE
        WHEN v.availability_status = 'UNDER_MAINTENANCE' THEN 'UNDER_MAINTENANCE'
        WHEN curr.booking_id IS NOT NULL THEN 'OCCUPIED'
        ELSE 'AVAILABLE'
    END AS live_status,
    curr.booking_id AS current_booking_id,
    curr.event_name AS current_event_name,
    curr.booked_by AS current_booked_by,
    curr.end_ts AS occupied_until,
    nxt.next_start_ts AS next_booked_at,
    nxt.next_event_name
FROM venue v
JOIN department_club dc
    ON v.managed_by_dept_id = dc.dept_id
-- Left join lateral to find any APPROVED booking happening right now
LEFT JOIN LATERAL (
    SELECT
        b.booking_id,
        e.event_name,
        u.name AS booked_by,
        b.end_ts
    FROM booking b
    JOIN event e ON b.event_id = e.event_id
    JOIN app_user u ON b.user_id = u.user_id
    WHERE b.venue_id = v.venue_id
      AND b.status = 'APPROVED'
      AND b.start_ts <= NOW()
      AND b.end_ts > NOW()
    LIMIT 1
) curr ON TRUE
-- Left join lateral to find the earliest upcoming APPROVED booking
LEFT JOIN LATERAL (
    SELECT
        b.start_ts AS next_start_ts,
        e.event_name AS next_event_name
    FROM booking b
    JOIN event e ON b.event_id = e.event_id
    WHERE b.venue_id = v.venue_id
      AND b.status = 'APPROVED'
      AND b.start_ts > NOW()
    ORDER BY b.start_ts ASC
    LIMIT 1
) nxt ON TRUE
ORDER BY v.venue_name;


-- ============================================================================
-- 2. v_pending_queue
-- Purpose: Ranks all PENDING booking requests per venue using Window Functions
--          (hybrid rule: lower priority_level first, then earlier
--          request_timestamp FCFS). Also flags whether approving a request
--          would clash with (and potentially preempt) an existing APPROVED
--          booking, and checks the 48-hour preemption rule.
-- Access: admin_role
-- ============================================================================
CREATE OR REPLACE VIEW v_pending_queue AS
SELECT
    b.booking_id,
    b.venue_id,
    v.venue_name,
    v.venue_type,
    v.capacity AS venue_capacity,
    v.managed_by_dept_id,
    b.user_id AS requester_id,
    u.name AS requester_name,
    u.role AS requester_role,
    dc.name AS requester_dept_club,
    e.event_id,
    e.event_name,
    e.event_type,
    ep.priority_level,
    ep.priority_name,
    b.start_ts,
    b.end_ts,
    b.expected_attendees,
    b.request_timestamp,
    -- Window Function 1: Rank within the same venue (priority first, then FCFS)
    RANK() OVER (
        PARTITION BY b.venue_id
        ORDER BY ep.priority_level ASC, b.request_timestamp ASC
    ) AS venue_queue_rank,
    -- Window Function 2: Strict tie-breaker position (never ties because booking_id is unique)
    ROW_NUMBER() OVER (
        PARTITION BY b.venue_id
        ORDER BY ep.priority_level ASC, b.request_timestamp ASC, b.booking_id ASC
    ) AS queue_position,
    -- Human-readable rank reason for the Admin UI
    'Priority ' || ep.priority_level || ' (' || ep.priority_name || ') • Requested ' ||
    TO_CHAR(b.request_timestamp AT TIME ZONE 'Asia/Kolkata', 'DD Mon HH24:MI:SS') AS rank_reason,
    -- Check if there is an overlapping APPROVED booking on the same venue
    conflict.approved_booking_id AS conflicting_booking_id,
    conflict.approved_event_name AS conflicting_event_name,
    conflict.approved_user_name AS conflicting_user_name,
    conflict.approved_priority_level AS conflicting_priority_level,
    -- Preemption eligibility check: strictly higher priority (lower number) AND > 48 hours away
    CASE
        WHEN conflict.approved_booking_id IS NULL THEN FALSE
        WHEN ep.priority_level < conflict.approved_priority_level
             AND b.start_ts > (NOW() + INTERVAL '48 hours') THEN TRUE
        ELSE FALSE
    END AS is_preemption_eligible,
    CASE
        WHEN conflict.approved_booking_id IS NULL THEN 'CLEAR'
        WHEN ep.priority_level < conflict.approved_priority_level
             AND b.start_ts > (NOW() + INTERVAL '48 hours') THEN 'PREEMPTION_REQUIRED'
        WHEN ep.priority_level < conflict.approved_priority_level
             AND b.start_ts <= (NOW() + INTERVAL '48 hours') THEN 'BLOCKED_WITHIN_48H'
        ELSE 'BLOCKED_EQUAL_OR_LOWER_PRIORITY'
    END AS conflict_status
FROM booking b
JOIN venue v ON b.venue_id = v.venue_id
JOIN app_user u ON b.user_id = u.user_id
JOIN department_club dc ON u.dept_id = dc.dept_id
JOIN event e ON b.event_id = e.event_id
JOIN event_priority ep ON e.priority_id = ep.priority_id
LEFT JOIN LATERAL (
    SELECT
        ab.booking_id AS approved_booking_id,
        ae.event_name AS approved_event_name,
        au.name AS approved_user_name,
        aep.priority_level AS approved_priority_level
    FROM booking ab
    JOIN event ae ON ab.event_id = ae.event_id
    JOIN event_priority aep ON ae.priority_id = aep.priority_id
    JOIN app_user au ON ab.user_id = au.user_id
    WHERE ab.venue_id = b.venue_id
      AND ab.status = 'APPROVED'
      AND tstzrange(ab.start_ts, ab.end_ts, '[)') && tstzrange(b.start_ts, b.end_ts, '[)')
    ORDER BY aep.priority_level ASC
    LIMIT 1
) conflict ON TRUE
WHERE b.status = 'PENDING'
ORDER BY v.venue_name ASC, venue_queue_rank ASC, b.request_timestamp ASC;


-- ============================================================================
-- 3. v_venue_utilization
-- Purpose: Aggregates booking counts, approved hours, preemption counts, and
--          average attendee fill-rate per venue for Admin reports.
-- Access: admin_role
-- ============================================================================
CREATE OR REPLACE VIEW v_venue_utilization AS
SELECT
    v.venue_id,
    v.venue_name,
    v.venue_type,
    v.capacity,
    v.location,
    v.availability_status,
    dc.name AS managed_by_department,
    COUNT(b.booking_id) AS total_requests,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'APPROVED') AS approved_bookings,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'PENDING') AS pending_bookings,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'REJECTED') AS rejected_bookings,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'PREEMPTED') AS preempted_bookings,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'CANCELLED') AS cancelled_bookings,
    COALESCE(
        ROUND(
            SUM(EXTRACT(EPOCH FROM (b.end_ts - b.start_ts)) / 3600.0)
            FILTER (WHERE b.status = 'APPROVED'),
            2
        ),
        0
    ) AS total_approved_hours,
    COALESCE(
        ROUND(
            AVG((b.expected_attendees::NUMERIC / v.capacity) * 100.0)
            FILTER (WHERE b.status = 'APPROVED'),
            1
        ),
        0
    ) AS avg_capacity_fill_pct
FROM venue v
JOIN department_club dc ON v.managed_by_dept_id = dc.dept_id
LEFT JOIN booking b ON v.venue_id = b.venue_id
GROUP BY
    v.venue_id,
    v.venue_name,
    v.venue_type,
    v.capacity,
    v.location,
    v.availability_status,
    dc.name
ORDER BY total_approved_hours DESC, approved_bookings DESC;


-- ============================================================================
-- 4. v_dept_usage
-- Purpose: Summarizes venue usage, total booked hours, and priority breakdown
--          across every department and student club.
-- Access: admin_role
-- ============================================================================
CREATE OR REPLACE VIEW v_dept_usage AS
SELECT
    dc.dept_id,
    dc.name AS dept_club_name,
    dc.type AS entity_type,
    COUNT(DISTINCT u.user_id) AS active_requesters,
    COUNT(b.booking_id) AS total_requests,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'APPROVED') AS approved_bookings,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'REJECTED') AS rejected_bookings,
    COUNT(b.booking_id) FILTER (WHERE b.status = 'PREEMPTED') AS preempted_bookings,
    COALESCE(
        ROUND(
            SUM(EXTRACT(EPOCH FROM (b.end_ts - b.start_ts)) / 3600.0)
            FILTER (WHERE b.status = 'APPROVED'),
            2
        ),
        0
    ) AS total_approved_hours,
    ROUND(
        AVG(ep.priority_level) FILTER (WHERE b.booking_id IS NOT NULL),
        2
    ) AS avg_priority_level
FROM department_club dc
LEFT JOIN app_user u ON dc.dept_id = u.dept_id
LEFT JOIN booking b ON u.user_id = b.user_id
LEFT JOIN event e ON b.event_id = e.event_id
LEFT JOIN event_priority ep ON e.priority_id = ep.priority_id
GROUP BY dc.dept_id, dc.name, dc.type
ORDER BY total_approved_hours DESC, approved_bookings DESC;


-- ============================================================================
-- 5. View Permissions (aligned with db/roles.sql)
-- ============================================================================
GRANT SELECT ON v_live_availability TO club_role, faculty_role, admin_role;
GRANT SELECT ON v_pending_queue, v_venue_utilization, v_dept_usage TO admin_role;