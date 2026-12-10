-- ============================================================================
-- SlotSync: Stored Function Implementations
-- File: db/functions.sql
-- Owner: Member A
-- Note: Function signatures are frozen for backend integration.
-- ============================================================================

-- 1. Submit a booking request (clubs & faculty)
CREATE OR REPLACE FUNCTION request_booking(
    p_user_id            INT,
    p_venue_id           INT,
    p_event_id           INT,
    p_start_ts           TIMESTAMPTZ,
    p_end_ts             TIMESTAMPTZ,
    p_expected_attendees INT
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_venue_status         VARCHAR(20);
    v_venue_capacity       INT;
    v_new_priority         INT;
    v_booking_id           INT;
    v_queue_rank           INT;
    v_has_approved_overlap BOOLEAN := FALSE;
    v_blocked_by_rule      BOOLEAN := FALSE;
BEGIN
    IF p_user_id IS NULL
       OR p_venue_id IS NULL
       OR p_event_id IS NULL
       OR p_start_ts IS NULL
       OR p_end_ts IS NULL
       OR p_expected_attendees IS NULL THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'All booking fields are required.'
        );
    END IF;

    IF p_end_ts <= p_start_ts THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'End time must be after start time.'
        );
    END IF;

    IF p_start_ts <= NOW() THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Cannot book a slot in the past.'
        );
    END IF;

    IF p_expected_attendees <= 0 THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Expected attendees must be greater than 0.'
        );
    END IF;

    SELECT availability_status, capacity
    INTO v_venue_status, v_venue_capacity
    FROM venue
    WHERE venue_id = p_venue_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Venue not found.'
        );
    END IF;

    IF v_venue_status <> 'AVAILABLE' THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Venue is currently under maintenance and cannot be booked.'
        );
    END IF;

    IF p_expected_attendees > v_venue_capacity THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', format(
                'Capacity exceeded. Venue holds %s, requested %s.',
                v_venue_capacity,
                p_expected_attendees
            )
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM app_user
        WHERE user_id = p_user_id
    ) THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'User not found.'
        );
    END IF;

    SELECT ep.priority_level
    INTO v_new_priority
    FROM event e
    JOIN event_priority ep ON e.priority_id = ep.priority_id
    WHERE e.event_id = p_event_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Event not found.'
        );
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM booking b
        WHERE b.venue_id = p_venue_id
          AND b.status = 'APPROVED'
          AND tstzrange(b.start_ts, b.end_ts, '[)')
              && tstzrange(p_start_ts, p_end_ts, '[)')
    )
    INTO v_has_approved_overlap;

    IF v_has_approved_overlap THEN
        SELECT EXISTS (
            SELECT 1
            FROM booking b
            JOIN event e ON b.event_id = e.event_id
            JOIN event_priority ep ON e.priority_id = ep.priority_id
            WHERE b.venue_id = p_venue_id
              AND b.status = 'APPROVED'
              AND tstzrange(b.start_ts, b.end_ts, '[)')
                  && tstzrange(p_start_ts, p_end_ts, '[)')
              AND (
                  ep.priority_level <= v_new_priority
                  OR b.start_ts <= NOW() + INTERVAL '48 hours'
              )
        )
        INTO v_blocked_by_rule;

        IF v_blocked_by_rule THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'message', 'Slot is already approved for an equal/higher priority event or is within the 48-hour lock window.'
            );
        END IF;
    END IF;

    INSERT INTO booking (
        user_id,
        venue_id,
        event_id,
        start_ts,
        end_ts,
        expected_attendees,
        status
    )
    VALUES (
        p_user_id,
        p_venue_id,
        p_event_id,
        p_start_ts,
        p_end_ts,
        p_expected_attendees,
        'PENDING'
    )
    RETURNING booking_id INTO v_booking_id;

    WITH ranked_queue AS (
        SELECT
            b.booking_id,
            RANK() OVER (
                PARTITION BY b.venue_id
                ORDER BY ep.priority_level ASC, b.request_timestamp ASC
            ) AS rnk
        FROM booking b
        JOIN event e ON b.event_id = e.event_id
        JOIN event_priority ep ON e.priority_id = ep.priority_id
        WHERE b.venue_id = p_venue_id
          AND b.status = 'PENDING'
          AND tstzrange(b.start_ts, b.end_ts, '[)')
              && tstzrange(p_start_ts, p_end_ts, '[)')
    )
    SELECT rnk
    INTO v_queue_rank
    FROM ranked_queue
    WHERE booking_id = v_booking_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', v_booking_id,
        'status', 'PENDING',
        'queue_rank', v_queue_rank,
        'preemption_candidate', v_has_approved_overlap,
        'message', CASE
            WHEN v_has_approved_overlap THEN
                'Request submitted as PENDING. Overlaps an approved booking but is eligible for preemption upon admin confirmation.'
            ELSE
                'Booking request submitted successfully.'
        END
    );
END;
$$;

-- 2. Approve a pending booking (admin only; handles preemption + 48h rule)
CREATE OR REPLACE FUNCTION approve_booking(
    p_booking_id         INT,
    p_admin_id           INT,
    p_remarks            TEXT    DEFAULT NULL,
    p_confirm_preemption BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_booking        RECORD;
    v_admin_dept_id  INT;
    v_is_super_admin BOOLEAN;
    v_venue_dept_id  INT;
    v_new_priority   INT;
    v_conflict_ids   INT[];
    v_blocked_by_rule BOOLEAN := FALSE;
BEGIN
    IF p_booking_id IS NULL OR p_admin_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'booking_id and admin_id are required.'
        );
    END IF;

    SELECT u.dept_id, a.is_super_admin
    INTO v_admin_dept_id, v_is_super_admin
    FROM admin a
    JOIN app_user u ON a.user_id = u.user_id
    WHERE a.user_id = p_admin_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Unauthorized: User is not an admin.'
        );
    END IF;

    SELECT b.venue_id
    INTO v_booking
    FROM booking b
    WHERE b.booking_id = p_booking_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Booking not found.'
        );
    END IF;

    SELECT managed_by_dept_id
    INTO v_venue_dept_id
    FROM venue
    WHERE venue_id = v_booking.venue_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Venue not found.'
        );
    END IF;

    IF NOT v_is_super_admin AND v_admin_dept_id <> v_venue_dept_id THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Unauthorized: You can only approve bookings for venues managed by your department.'
        );
    END IF;

    SELECT b.*, ep.priority_level
    INTO v_booking
    FROM booking b
    JOIN event e ON b.event_id = e.event_id
    JOIN event_priority ep ON e.priority_id = ep.priority_id
    WHERE b.booking_id = p_booking_id
    FOR UPDATE OF b;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Booking not found.'
        );
    END IF;

    IF v_booking.status <> 'PENDING' THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', format(
                'Only PENDING bookings can be approved (current status: %s).',
                v_booking.status
            )
        );
    END IF;

    v_new_priority := v_booking.priority_level;

    SELECT ARRAY_AGG(b.booking_id)
    INTO v_conflict_ids
    FROM booking b
    WHERE b.venue_id = v_booking.venue_id
      AND b.status = 'APPROVED'
      AND b.booking_id <> p_booking_id
      AND tstzrange(b.start_ts, b.end_ts, '[)')
          && tstzrange(v_booking.start_ts, v_booking.end_ts, '[)');

    IF v_conflict_ids IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1
            FROM booking b
            JOIN event e ON b.event_id = e.event_id
            JOIN event_priority ep ON e.priority_id = ep.priority_id
            WHERE b.booking_id = ANY(v_conflict_ids)
              AND (
                  ep.priority_level <= v_new_priority
                  OR b.start_ts <= NOW() + INTERVAL '48 hours'
              )
        )
        INTO v_blocked_by_rule;

        IF v_blocked_by_rule THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'message', 'Cannot approve: Overlaps an equal/higher priority booking or is within the 48-hour lock window.'
            );
        END IF;

        IF p_confirm_preemption IS DISTINCT FROM TRUE THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'requires_preemption_confirmation', TRUE,
                'conflicting_booking_ids', v_conflict_ids,
                'message', 'This approval will preempt an existing lower-priority booking. Please confirm preemption.'
            );
        END IF;

        UPDATE booking
        SET status = 'PREEMPTED',
            preempted_by = p_booking_id
        WHERE booking_id = ANY(v_conflict_ids);
    END IF;

    UPDATE booking
    SET status = 'APPROVED'
    WHERE booking_id = p_booking_id;

    INSERT INTO approval (booking_id, admin_id, approval_status, remarks)
    VALUES (p_booking_id, p_admin_id, 'APPROVED', p_remarks);

    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', p_booking_id,
        'status', 'APPROVED',
        'preempted_booking_ids', COALESCE(v_conflict_ids, ARRAY[]::INT[]),
        'message', CASE
            WHEN v_conflict_ids IS NOT NULL THEN
                'Booking approved and lower-priority booking(s) preempted.'
            ELSE
                'Booking approved successfully.'
        END
    );
END;
$$;

-- 3. Reject a pending booking (admin only)
CREATE OR REPLACE FUNCTION reject_booking(
    p_booking_id INT,
    p_admin_id   INT,
    p_remarks    TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_admin_dept_id  INT;
    v_is_super_admin BOOLEAN;
    v_venue_id       INT;
    v_venue_dept_id  INT;
    v_status         VARCHAR(20);
BEGIN
    IF p_booking_id IS NULL OR p_admin_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'booking_id and admin_id are required.'
        );
    END IF;

    SELECT u.dept_id, a.is_super_admin
    INTO v_admin_dept_id, v_is_super_admin
    FROM admin a
    JOIN app_user u ON a.user_id = u.user_id
    WHERE a.user_id = p_admin_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Unauthorized: User is not an admin.'
        );
    END IF;

    SELECT venue_id
    INTO v_venue_id
    FROM booking
    WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Booking not found.'
        );
    END IF;

    SELECT managed_by_dept_id
    INTO v_venue_dept_id
    FROM venue
    WHERE venue_id = v_venue_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Venue not found.'
        );
    END IF;

    IF NOT v_is_super_admin AND v_admin_dept_id <> v_venue_dept_id THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Unauthorized: You can only reject bookings for venues managed by your department.'
        );
    END IF;

    SELECT status
    INTO v_status
    FROM booking
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Booking not found.'
        );
    END IF;

    IF v_status <> 'PENDING' THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', format(
                'Only PENDING bookings can be rejected (current status: %s).',
                v_status
            )
        );
    END IF;

    UPDATE booking
    SET status = 'REJECTED'
    WHERE booking_id = p_booking_id;

    INSERT INTO approval (booking_id, admin_id, approval_status, remarks)
    VALUES (p_booking_id, p_admin_id, 'REJECTED', p_remarks);

    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', p_booking_id,
        'status', 'REJECTED',
        'message', 'Booking rejected successfully.'
    );
END;
$$;

-- 4. Cancel a pending or approved booking (owner or admin)
CREATE OR REPLACE FUNCTION cancel_booking(
    p_booking_id INT,
    p_user_id    INT
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_owner_id      INT;
    v_status        VARCHAR(20);
    v_venue_id      INT;
    v_venue_dept_id INT;
    v_is_auth_admin BOOLEAN := FALSE;
BEGIN
    IF p_booking_id IS NULL OR p_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'booking_id and user_id are required.'
        );
    END IF;

    SELECT venue_id
    INTO v_venue_id
    FROM booking
    WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Booking not found.'
        );
    END IF;

    SELECT managed_by_dept_id
    INTO v_venue_dept_id
    FROM venue
    WHERE venue_id = v_venue_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Venue not found.'
        );
    END IF;

    SELECT user_id, status
    INTO v_owner_id, v_status
    FROM booking
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Booking not found.'
        );
    END IF;

    IF v_status NOT IN ('PENDING', 'APPROVED') THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', format('Cannot cancel a booking with status: %s.', v_status)
        );
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM admin a
        JOIN app_user u ON a.user_id = u.user_id
        WHERE a.user_id = p_user_id
          AND (a.is_super_admin = TRUE OR u.dept_id = v_venue_dept_id)
    )
    INTO v_is_auth_admin;

    IF p_user_id <> v_owner_id AND NOT v_is_auth_admin THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Unauthorized: Only the booking owner or venue admin can cancel.'
        );
    END IF;

    UPDATE booking
    SET status = 'CANCELLED'
    WHERE booking_id = p_booking_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', p_booking_id,
        'status', 'CANCELLED',
        'message', 'Booking cancelled successfully.'
    );
END;
$$;

-- 5. Suggest free alternative venues with enough capacity for the same slot
CREATE OR REPLACE FUNCTION get_alternatives(
    p_venue_id           INT,
    p_start_ts           TIMESTAMPTZ,
    p_end_ts             TIMESTAMPTZ,
    p_expected_attendees INT
)
RETURNS TABLE (
    venue_id   INT,
    venue_name VARCHAR,
    venue_type VARCHAR,
    capacity   INT,
    location   VARCHAR
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT v.venue_id, v.venue_name, v.venue_type, v.capacity, v.location
    FROM venue v
    WHERE v.availability_status = 'AVAILABLE'
      AND v.capacity >= p_expected_attendees
      AND v.venue_id <> p_venue_id
      AND NOT EXISTS (
          SELECT 1
          FROM booking b
          WHERE b.venue_id = v.venue_id
            AND b.status = 'APPROVED'
            AND tstzrange(b.start_ts, b.end_ts, '[)')
                && tstzrange(p_start_ts, p_end_ts, '[)')
      )
    ORDER BY v.capacity ASC
    LIMIT 5;
END;
$$;