-- ============================================================================
-- SlotSync: Concurrency & Row-Locking Viva Demo (Step 6)
-- File: db/concurrency_demo.sql
-- Owner: Member A
-- Proves: SELECT ... FOR UPDATE serializes simultaneous approvals on the same
--         venue so exactly one succeeds and the other is cleanly rejected.
-- ============================================================================

-- ============================================================================
-- STEP 0: SETUP (Run once in Terminal 1 as postgres)
-- ============================================================================
\set ON_ERROR_STOP on

INSERT INTO department_club (name, type)
VALUES ('Demo Dept', 'DEPARTMENT'), ('Demo Club', 'CLUB')
ON CONFLICT (name) DO NOTHING;

INSERT INTO event_priority (priority_name, priority_level)
VALUES ('Major club event', 3)
ON CONFLICT (priority_level) DO NOTHING;

INSERT INTO app_user (name, email, password_hash, role, dept_id)
SELECT 'Demo Admin', 'demo.admin@sjec.ac.in', 'hash', 'ADMIN', dept_id
FROM department_club
WHERE name = 'Demo Dept'
ON CONFLICT (email) DO NOTHING;

INSERT INTO admin (user_id, is_super_admin)
SELECT user_id, TRUE
FROM app_user
WHERE email = 'demo.admin@sjec.ac.in'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO app_user (name, email, password_hash, role, dept_id)
SELECT 'Demo Club Lead', 'demo.club@sjec.ac.in', 'hash', 'CLUB_MEMBER', dept_id
FROM department_club
WHERE name = 'Demo Club'
ON CONFLICT (email) DO NOTHING;

INSERT INTO venue (
    venue_name,
    venue_type,
    capacity,
    location,
    availability_status,
    managed_by_dept_id
)
SELECT 'Concurrency Demo Lab', 'LAB', 60, 'Block 3', 'AVAILABLE', dept_id
FROM department_club
WHERE name = 'Demo Dept'
ON CONFLICT (venue_name) DO NOTHING;

-- Remove requests left by a previous run of this dedicated demo venue.
DELETE FROM booking
WHERE venue_id = (
    SELECT venue_id
    FROM venue
    WHERE venue_name = 'Concurrency Demo Lab'
);

INSERT INTO event (event_name, event_type, description, priority_id)
SELECT 'Workshop A', 'WORKSHOP', 'Concurrency Test A', priority_id
FROM event_priority
WHERE priority_level = 3
  AND NOT EXISTS (
      SELECT 1 FROM event WHERE description = 'Concurrency Test A'
  );

INSERT INTO event (event_name, event_type, description, priority_id)
SELECT 'Workshop B', 'WORKSHOP', 'Concurrency Test B', priority_id
FROM event_priority
WHERE priority_level = 3
  AND NOT EXISTS (
      SELECT 1 FROM event WHERE description = 'Concurrency Test B'
  );

-- Save one timestamp so both requests target the exact same half-open range.
SELECT to_char(
    date_trunc('minute', NOW() + INTERVAL '5 days'),
    'YYYY-MM-DD HH24:MI:SSOF'
) AS demo_slot_start
\gset

SELECT request_booking(
    (SELECT user_id FROM app_user WHERE email = 'demo.club@sjec.ac.in'),
    (SELECT venue_id FROM venue WHERE venue_name = 'Concurrency Demo Lab'),
    (SELECT event_id FROM event WHERE description = 'Concurrency Test A'),
    :'demo_slot_start'::TIMESTAMPTZ,
    :'demo_slot_start'::TIMESTAMPTZ + INTERVAL '2 hours',
    40
) AS booking_a_result
\gset
\echo Booking A response: :booking_a_result

SELECT request_booking(
    (SELECT user_id FROM app_user WHERE email = 'demo.club@sjec.ac.in'),
    (SELECT venue_id FROM venue WHERE venue_name = 'Concurrency Demo Lab'),
    (SELECT event_id FROM event WHERE description = 'Concurrency Test B'),
    :'demo_slot_start'::TIMESTAMPTZ,
    :'demo_slot_start'::TIMESTAMPTZ + INTERVAL '2 hours',
    40
) AS booking_b_result
\gset
\echo Booking B response: :booking_b_result

SELECT booking_id, status, start_ts, end_ts
FROM booking
WHERE venue_id = (
    SELECT venue_id
    FROM venue
    WHERE venue_name = 'Concurrency Demo Lab'
)
  AND start_ts = :'demo_slot_start'::TIMESTAMPTZ
ORDER BY booking_id;

-- Note the two booking IDs above as <ID_A> and <ID_B>.

-- ============================================================================
-- LIVE TWO-TERMINAL DEMO (Run side-by-side in two psql windows)
-- Open two PowerShell terminals and connect both with:
--   docker exec -it slotsync_db psql -U postgres -d slotsync
-- ============================================================================

-- [TERMINAL 1] Start a transaction and approve Booking A (DO NOT COMMIT YET!)
-- BEGIN;
-- SELECT approve_booking(
--     <ID_A>,
--     (SELECT user_id FROM app_user WHERE email = 'demo.admin@sjec.ac.in'),
--     'Approved in Session 1',
--     FALSE
-- );
-- Terminal 1 succeeds and holds the FOR UPDATE lock on the venue.

-- [TERMINAL 2] While Terminal 1 is still open, try to approve Booking B:
-- BEGIN;
-- SELECT approve_booking(
--     <ID_B>,
--     (SELECT user_id FROM app_user WHERE email = 'demo.admin@sjec.ac.in'),
--     'Approved in Session 2',
--     FALSE
-- );
-- Terminal 2 waits because Terminal 1 holds the venue row lock.

-- [TERMINAL 1] Commit:
-- COMMIT;
-- Terminal 2 unblocks, rechecks overlaps, and returns success: false because
-- the equal-priority Booking A is now approved.

-- [TERMINAL 2] Finish its transaction:
-- COMMIT;

-- ============================================================================
-- STEP 3: CLEANUP (Run after the demo/screenshots to keep the DB clean)
-- ============================================================================
-- DELETE FROM audit_log
-- WHERE user_id IN (
--     SELECT user_id FROM app_user
--     WHERE email IN ('demo.admin@sjec.ac.in', 'demo.club@sjec.ac.in')
-- );
-- DELETE FROM booking
-- WHERE venue_id = (
--     SELECT venue_id FROM venue WHERE venue_name = 'Concurrency Demo Lab'
-- );
-- DELETE FROM event
-- WHERE description IN ('Concurrency Test A', 'Concurrency Test B');
-- DELETE FROM venue WHERE venue_name = 'Concurrency Demo Lab';
-- DELETE FROM admin
-- WHERE user_id = (
--     SELECT user_id FROM app_user WHERE email = 'demo.admin@sjec.ac.in'
-- );
-- DELETE FROM app_user
-- WHERE email IN ('demo.admin@sjec.ac.in', 'demo.club@sjec.ac.in');
-- DELETE FROM department_club WHERE name IN ('Demo Dept', 'Demo Club');
