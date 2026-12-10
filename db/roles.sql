-- ============================================================================
-- SlotSync: PostgreSQL Roles & DB-Level Security (GRANT / REVOKE)
-- File: db/roles.sql
-- Owner: Member A (coordinated with Member B)
-- ============================================================================

-- 1. Create roles idempotently (safe to re-run)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'club_role') THEN
        CREATE ROLE club_role NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'faculty_role') THEN
        CREATE ROLE faculty_role NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admin_role') THEN
        CREATE ROLE admin_role NOLOGIN;
    END IF;
END
$$;

-- 2. Lock down default PUBLIC privileges
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

-- 3. Make core booking functions SECURITY DEFINER
-- This allows roles with EXECUTE permission to run the controlled business logic
-- without needing direct INSERT/UPDATE privileges on booking or approval.
ALTER FUNCTION request_booking(INT, INT, INT, TIMESTAMPTZ, TIMESTAMPTZ, INT)
    SECURITY DEFINER SET search_path = public, pg_temp;

ALTER FUNCTION approve_booking(INT, INT, TEXT, BOOLEAN)
    SECURITY DEFINER SET search_path = public, pg_temp;

ALTER FUNCTION reject_booking(INT, INT, TEXT)
    SECURITY DEFINER SET search_path = public, pg_temp;

ALTER FUNCTION cancel_booking(INT, INT)
    SECURITY DEFINER SET search_path = public, pg_temp;

ALTER FUNCTION get_alternatives(INT, TIMESTAMPTZ, TIMESTAMPTZ, INT)
    SECURITY DEFINER SET search_path = public, pg_temp;

-- ============================================================================
-- 4. CLUB_ROLE & FACULTY_ROLE Permissions
-- Can browse venues/bookings, create events, read/mark notifications,
-- and call request_booking / cancel_booking / get_alternatives ONLY.
-- ============================================================================
GRANT USAGE ON SCHEMA public TO club_role, faculty_role;

GRANT SELECT ON
    department_club,
    venue,
    event_priority,
    event,
    booking,
    approval,
    notification
TO club_role, faculty_role;

-- Allow creating events before requesting a booking, and marking own notifications read
GRANT INSERT ON event TO club_role, faculty_role;
GRANT USAGE, SELECT ON SEQUENCE event_event_id_seq TO club_role, faculty_role;
GRANT UPDATE (is_read) ON notification TO club_role, faculty_role;

-- Explicitly allowed stored functions (NO approve_booking / reject_booking)
GRANT EXECUTE ON FUNCTION
    request_booking(INT, INT, INT, TIMESTAMPTZ, TIMESTAMPTZ, INT),
    cancel_booking(INT, INT),
    get_alternatives(INT, TIMESTAMPTZ, TIMESTAMPTZ, INT)
TO club_role, faculty_role;

-- ============================================================================
-- 5. ADMIN_ROLE Permissions
-- Can manage venues and priorities, inspect audit_log, and call all 5 functions.
-- Still blocked from direct INSERT/UPDATE/DELETE on booking, approval, audit_log.
-- ============================================================================
GRANT USAGE ON SCHEMA public TO admin_role;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO admin_role;

-- Venue, priority, and event management
GRANT INSERT, UPDATE, DELETE ON venue, event_priority, event TO admin_role;
GRANT USAGE, SELECT ON SEQUENCE
    venue_venue_id_seq,
    event_priority_priority_id_seq,
    event_event_id_seq
TO admin_role;
GRANT UPDATE (is_read) ON notification TO admin_role;

-- Allowed to call all 5 stored functions
GRANT EXECUTE ON FUNCTION
    request_booking(INT, INT, INT, TIMESTAMPTZ, TIMESTAMPTZ, INT),
    approve_booking(INT, INT, TEXT, BOOLEAN),
    reject_booking(INT, INT, TEXT),
    cancel_booking(INT, INT),
    get_alternatives(INT, TIMESTAMPTZ, TIMESTAMPTZ, INT)
TO admin_role;

-- ============================================================================
-- 6. Views (Uncomment once Member D merges db/views.sql into dev)
-- ============================================================================
-- GRANT SELECT ON v_live_availability TO club_role, faculty_role, admin_role;
-- GRANT SELECT ON v_pending_queue, v_venue_utilization, v_dept_usage TO admin_role;
