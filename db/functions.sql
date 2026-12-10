-- ============================================================================
-- SlotSync: Stored Function Contracts (Week 1 Stubs)
-- File: db/functions.sql
-- Owner: Member A
-- Note: Signatures are frozen. Real logic will be filled in Weeks 2-4.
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
BEGIN
    -- Stub response for Week 1 integration
    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', NULL,
        'status', 'PENDING',
        'queue_rank', 1,
        'message', 'STUB: request_booking not implemented yet'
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
BEGIN
    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', p_booking_id,
        'status', 'APPROVED',
        'preempted_booking_id', NULL,
        'message', 'STUB: approve_booking not implemented yet'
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
BEGIN
    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', p_booking_id,
        'status', 'REJECTED',
        'message', 'STUB: reject_booking not implemented yet'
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
BEGIN
    RETURN jsonb_build_object(
        'success', TRUE,
        'booking_id', p_booking_id,
        'status', 'CANCELLED',
        'message', 'STUB: cancel_booking not implemented yet'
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
    LIMIT 5;
END;
$$;