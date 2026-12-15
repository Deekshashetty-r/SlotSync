-- ============================================================================
-- SlotSync: College Venue & Classroom Booking System
-- File: db/schema.sql
-- Database: PostgreSQL 16 (Timezone: IST / Asia/Kolkata)
-- Owner: Member A
-- ============================================================================

-- Set session timezone to IST
SET TIME ZONE 'Asia/Kolkata';

-- Required for combining equality (=) on venue_id with range overlap (&&) in GiST
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ----------------------------------------------------------------------------
-- 1. department_club
-- Stores academic departments, independent student clubs, and central admin (AD)
-- ----------------------------------------------------------------------------
CREATE TABLE department_club (
    dept_id SERIAL PRIMARY KEY,
    name    VARCHAR(100) NOT NULL UNIQUE,
    type    VARCHAR(20)  NOT NULL
            CHECK (type IN ('DEPARTMENT', 'CLUB', 'ADMINISTRATION'))
);

-- ----------------------------------------------------------------------------
-- 2. app_user
-- All system users: club members, faculty, and admins
-- ----------------------------------------------------------------------------
CREATE TABLE app_user (
    user_id       SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT         NOT NULL,
    role          VARCHAR(20)  NOT NULL
                  CHECK (role IN ('CLUB_MEMBER', 'FACULTY', 'ADMIN')),
    dept_id       INT          NOT NULL REFERENCES department_club(dept_id)
                  ON UPDATE CASCADE ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- 3. admin
-- Specialization of app_user (HODs for departments, AD for central halls)
-- ----------------------------------------------------------------------------
CREATE TABLE admin (
    user_id        INT PRIMARY KEY REFERENCES app_user(user_id)
                   ON UPDATE CASCADE ON DELETE CASCADE,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE
);

-- ----------------------------------------------------------------------------
-- 4. venue
-- Classrooms, labs, seminar halls, and the auditorium
-- managed_by_dept_id links labs to their Department and common halls to AD
-- ----------------------------------------------------------------------------
CREATE TABLE venue (
    venue_id            SERIAL PRIMARY KEY,
    venue_name          VARCHAR(100) NOT NULL UNIQUE,
    venue_type          VARCHAR(20)  NOT NULL
                        CHECK (venue_type IN ('CLASSROOM', 'SEMINAR_HALL', 'LAB', 'AUDITORIUM')),
    capacity            INT          NOT NULL CHECK (capacity > 0),
    location            VARCHAR(150) NOT NULL,
    availability_status VARCHAR(20)  NOT NULL DEFAULT 'AVAILABLE'
                        CHECK (availability_status IN ('AVAILABLE', 'UNDER_MAINTENANCE')),
    managed_by_dept_id  INT          NOT NULL REFERENCES department_club(dept_id)
                        ON UPDATE CASCADE ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- 5. event_priority
-- 1 = Exam/Academic, 2 = Departmental/Official, 3 = Major Club, 4 = Routine Club
-- ----------------------------------------------------------------------------
CREATE TABLE event_priority (
    priority_id    SERIAL PRIMARY KEY,
    priority_name  VARCHAR(100) NOT NULL UNIQUE,
    priority_level INT          NOT NULL UNIQUE CHECK (priority_level BETWEEN 1 AND 4)
);

-- ----------------------------------------------------------------------------
-- 6. event
-- Event details linked to a priority tier
-- ----------------------------------------------------------------------------
CREATE TABLE event (
    event_id    SERIAL PRIMARY KEY,
    event_name  VARCHAR(150) NOT NULL,
    event_type  VARCHAR(50)  NOT NULL,
    description TEXT,
    priority_id INT          NOT NULL REFERENCES event_priority(priority_id)
                ON UPDATE CASCADE ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- 7. booking
-- Core reservation table with partial GiST exclusion constraint
-- ----------------------------------------------------------------------------
CREATE TABLE booking (
    booking_id         SERIAL PRIMARY KEY,
    user_id            INT         NOT NULL REFERENCES app_user(user_id)
                       ON UPDATE CASCADE ON DELETE RESTRICT,
    venue_id           INT         NOT NULL REFERENCES venue(venue_id)
                       ON UPDATE CASCADE ON DELETE RESTRICT,
    event_id           INT         NOT NULL REFERENCES event(event_id)
                       ON UPDATE CASCADE ON DELETE RESTRICT,
    start_ts           TIMESTAMPTZ NOT NULL,
    end_ts             TIMESTAMPTZ NOT NULL,
    expected_attendees INT         NOT NULL CHECK (expected_attendees > 0),
    request_timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status             VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'PREEMPTED', 'CANCELLED')),
    preempted_by       INT         NULL REFERENCES booking(booking_id)
                       ON UPDATE CASCADE ON DELETE SET NULL,

    -- Basic time sanity check
    CONSTRAINT chk_booking_time_range CHECK (end_ts > start_ts),

    -- A booking cannot preempt itself
    CONSTRAINT chk_no_self_preemption CHECK (preempted_by IS NULL OR preempted_by <> booking_id),

    -- Partial GiST Exclusion Constraint:
    -- Guarantees NO two APPROVED bookings can ever overlap on the same venue.
    -- '[)' (half-open range) allows back-to-back bookings (e.g., 10:00-11:00 and 11:00-12:00).
    CONSTRAINT no_overlapping_approved_bookings
        EXCLUDE USING GIST (
            venue_id WITH =,
            tstzrange(start_ts, end_ts, '[)') WITH &&
        )
        WHERE (status = 'APPROVED')
);

-- ----------------------------------------------------------------------------
-- 8. approval
-- Records every admin approve/reject decision with remarks
-- ----------------------------------------------------------------------------
CREATE TABLE approval (
    approval_id        SERIAL PRIMARY KEY,
    booking_id         INT         NOT NULL REFERENCES booking(booking_id)
                       ON UPDATE CASCADE ON DELETE CASCADE,
    admin_id           INT         NOT NULL REFERENCES admin(user_id)
                       ON UPDATE CASCADE ON DELETE RESTRICT,
    approval_status    VARCHAR(20) NOT NULL
                       CHECK (approval_status IN ('APPROVED', 'REJECTED')),
    approval_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    remarks            TEXT
);

-- ----------------------------------------------------------------------------
-- 9. audit_log
-- Populated automatically by triggers on booking and approval changes
-- ----------------------------------------------------------------------------
CREATE TABLE audit_log (
    audit_id    SERIAL PRIMARY KEY,
    user_id     INT          NULL REFERENCES app_user(user_id)
                ON UPDATE CASCADE ON DELETE SET NULL,
    entity_name VARCHAR(50)  NOT NULL,
    record_id   INT          NOT NULL,
    action      VARCHAR(20)  NOT NULL
                CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
    old_value   JSONB,
    new_value   JSONB,
    timestamp   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. notification
-- In-app notifications auto-created when booking status changes
-- ----------------------------------------------------------------------------
CREATE TABLE notification (
    notification_id SERIAL PRIMARY KEY,
    user_id         INT         NOT NULL REFERENCES app_user(user_id)
                    ON UPDATE CASCADE ON DELETE CASCADE,
    message         TEXT        NOT NULL,
    is_read         BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);