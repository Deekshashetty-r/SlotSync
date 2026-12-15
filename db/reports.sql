-- ============================================================================
-- SlotSync: Complex Analytical Report Queries (4+ Table Joins, CTEs, HAVING)
-- File: db/reports.sql
-- Owner: Member D
-- ============================================================================

SET TIME ZONE 'Asia/Kolkata';

-- ============================================================================
-- Report 1: Most-Clashed Venues & Time Windows
-- Demonstrates: 4-table JOIN, CTE (WITH), Subquery, GROUP BY, HAVING,
--               PostgreSQL range overlap operator (&&)
-- ============================================================================
WITH overlapping_pairs AS (
    SELECT
        b1.venue_id,
        DATE_TRUNC('hour', b1.start_ts AT TIME ZONE 'Asia/Kolkata') AS clash_hour_ist,
        b1.booking_id AS booking_1_id,
        b2.booking_id AS booking_2_id,
        b1.event_id AS event_1_id,
        b2.event_id AS event_2_id
    FROM booking b1
    JOIN booking b2
        ON b1.venue_id = b2.venue_id
       AND b1.booking_id < b2.booking_id
       AND tstzrange(b1.start_ts, b1.end_ts, '[)') && tstzrange(b2.start_ts, b2.end_ts, '[)')
    WHERE b1.status <> 'CANCELLED'
      AND b2.status <> 'CANCELLED'
)
SELECT
    v.venue_name,
    v.venue_type,
    dc.name AS managed_by,
    EXTRACT(DOW FROM op.clash_hour_ist) AS day_of_week_num,
    TO_CHAR(op.clash_hour_ist, 'Day') AS day_name,
    EXTRACT(HOUR FROM op.clash_hour_ist) AS hour_of_day,
    COUNT(*) AS total_clash_pairs,
    COUNT(DISTINCT op.booking_1_id) + COUNT(DISTINCT op.booking_2_id) AS involved_requests,
    STRING_AGG(DISTINCT e.event_name, ', ') AS sample_events
FROM overlapping_pairs op
JOIN venue v ON op.venue_id = v.venue_id
JOIN department_club dc ON v.managed_by_dept_id = dc.dept_id
JOIN event e ON op.event_1_id = e.event_id
GROUP BY
    v.venue_name,
    v.venue_type,
    dc.name,
    EXTRACT(DOW FROM op.clash_hour_ist),
    TO_CHAR(op.clash_hour_ist, 'Day'),
    EXTRACT(HOUR FROM op.clash_hour_ist)
HAVING COUNT(*) >= 1
ORDER BY total_clash_pairs DESC, hour_of_day ASC;


-- ============================================================================
-- Report 2: High-Demand Departments Exceeding Average Utilization
-- Demonstrates: 5-table JOIN (department_club -> app_user -> booking ->
--               event -> event_priority), CTE, Scalar Subquery in HAVING
-- ============================================================================
WITH dept_metrics AS (
    SELECT
        dc.dept_id,
        dc.name AS dept_club_name,
        dc.type AS entity_type,
        COUNT(b.booking_id) AS total_bookings,
        COUNT(b.booking_id) FILTER (WHERE b.status = 'APPROVED') AS approved_count,
        COUNT(b.booking_id) FILTER (WHERE b.status = 'PREEMPTED') AS preempted_count,
        COALESCE(
            ROUND(
                SUM(EXTRACT(EPOCH FROM (b.end_ts - b.start_ts)) / 3600.0)
                FILTER (WHERE b.status = 'APPROVED'),
                2
            ),
            0
        ) AS approved_hours,
        MIN(ep.priority_level) AS highest_priority_used
    FROM department_club dc
    JOIN app_user u ON dc.dept_id = u.dept_id
    JOIN booking b ON u.user_id = b.user_id
    JOIN event e ON b.event_id = e.event_id
    JOIN event_priority ep ON e.priority_id = ep.priority_id
    GROUP BY dc.dept_id, dc.name, dc.type
)
SELECT
    dm.dept_club_name,
    dm.entity_type,
    dm.total_bookings,
    dm.approved_count,
    dm.preempted_count,
    dm.approved_hours,
    dm.highest_priority_used
FROM dept_metrics dm
GROUP BY
    dm.dept_club_name,
    dm.entity_type,
    dm.total_bookings,
    dm.approved_count,
    dm.preempted_count,
    dm.approved_hours,
    dm.highest_priority_used
HAVING dm.approved_hours >= (
    SELECT COALESCE(AVG(approved_hours), 0) FROM dept_metrics
)
ORDER BY dm.approved_hours DESC;


-- ============================================================================
-- Report 3: Complete Admin Audit & Preemption Trail
-- Demonstrates: 6-table JOIN (booking -> venue -> app_user -> department_club
--               -> event -> event_priority + LEFT JOIN approval & admin)
-- ============================================================================
SELECT
    b.booking_id,
    v.venue_name,
    e.event_name,
    ep.priority_name,
    requester.name AS requested_by,
    dc.name AS dept_or_club,
    b.start_ts AT TIME ZONE 'Asia/Kolkata' AS start_ist,
    b.end_ts AT TIME ZONE 'Asia/Kolkata' AS end_ist,
    b.status AS current_status,
    b.preempted_by AS preempted_by_booking_id,
    approver.name AS reviewed_by_admin,
    ap.approval_status,
    ap.remarks,
    ap.approval_timestamp AT TIME ZONE 'Asia/Kolkata' AS reviewed_at_ist
FROM booking b
JOIN venue v ON b.venue_id = v.venue_id
JOIN app_user requester ON b.user_id = requester.user_id
JOIN department_club dc ON requester.dept_id = dc.dept_id
JOIN event e ON b.event_id = e.event_id
JOIN event_priority ep ON e.priority_id = ep.priority_id
LEFT JOIN approval ap ON b.booking_id = ap.booking_id
LEFT JOIN app_user approver ON ap.admin_id = approver.user_id
ORDER BY b.request_timestamp DESC;