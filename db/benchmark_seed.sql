-- ============================================================================
-- SlotSync: Synthetic Benchmark Seed (~10,000 Bookings for EXPLAIN ANALYZE)
-- File: db/benchmark_seed.sql
-- Purpose: Inserts 10,000 clearly tagged '[BENCHMARK]' bookings (plus trigger-
--          generated audit_log rows) spread across all venues & future dates
--          without violating GiST exclusion or past-date triggers.
-- ============================================================================

SET TIME ZONE 'Asia/Kolkata';

BEGIN;

-- 1. Ensure 4 tagged benchmark events exist (one per priority level 1..4)
INSERT INTO event (event_name, event_type, description, priority_id)
SELECT
    '[BENCHMARK] Synthetic Load Event P' || ep.priority_level,
    'BENCHMARK',
    'Synthetic benchmark event for query plan and index testing.',
    ep.priority_id
FROM event_priority ep
WHERE NOT EXISTS (
    SELECT 1
    FROM event e
    WHERE e.event_name = '[BENCHMARK] Synthetic Load Event P' || ep.priority_level
);

-- 2. Insert 10,000 non-overlapping future synthetic bookings across all venues
WITH
venue_list AS (
    SELECT
        ARRAY_AGG(venue_id ORDER BY venue_id) AS ids,
        ARRAY_AGG(capacity ORDER BY venue_id) AS caps,
        COUNT(*) AS cnt
    FROM venue
),
user_list AS (
    SELECT
        ARRAY_AGG(user_id ORDER BY user_id) AS ids,
        COUNT(*) AS cnt
    FROM app_user
    WHERE role IN ('CLUB_MEMBER', 'FACULTY')
),
bench_events AS (
    SELECT ARRAY_AGG(e.event_id ORDER BY ep.priority_level) AS ids
    FROM event e
    JOIN event_priority ep ON e.priority_id = ep.priority_id
    WHERE e.event_name LIKE '[BENCHMARK]%'
),
series AS (
    SELECT
        gs AS n,
        ((gs - 1) % vl.cnt::int) + 1 AS v_idx,
        ((gs - 1) / vl.cnt::int)::int AS slot_day_idx,
        ((gs - 1) % ul.cnt::int) + 1 AS u_idx,
        ((gs - 1) % ARRAY_LENGTH(be.ids, 1)) + 1 AS e_idx,
        vl.ids AS v_ids,
        vl.caps AS v_caps,
        ul.ids AS u_ids,
        be.ids AS e_ids
    FROM generate_series(1, 10000) AS gs
    CROSS JOIN venue_list vl
    CROSS JOIN user_list ul
    CROSS JOIN bench_events be
)
INSERT INTO booking (
    user_id,
    venue_id,
    event_id,
    start_ts,
    end_ts,
    expected_attendees,
    request_timestamp,
    status
)
SELECT
    s.u_ids[s.u_idx],
    s.v_ids[s.v_idx],
    s.e_ids[s.e_idx],
    (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
        + make_interval(days => 30 + (s.slot_day_idx * 2), hours => 9))
        AT TIME ZONE 'Asia/Kolkata',
    (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
        + make_interval(days => 30 + (s.slot_day_idx * 2), hours => 10))
        AT TIME ZONE 'Asia/Kolkata',
    GREATEST(10, LEAST(s.v_caps[s.v_idx], 25 + (s.n % 30))),
    NOW() - make_interval(mins => (10000 - s.n)),
    CASE
        WHEN s.n % 20 = 0 THEN 'PENDING'       -- 5% pending (500 rows)
        WHEN s.n % 10 = 1 THEN 'CANCELLED'     -- 10% cancelled (1,000 rows)
        WHEN s.n % 5  = 2 THEN 'REJECTED'      -- 20% rejected (2,000 rows)
        ELSE 'APPROVED'                        -- 65% approved (6,500 rows)
    END
FROM series s;

COMMIT;

ANALYZE;

-- ============================================================================
-- Cleanup Reference (restores DB to clean SJEC seed state):
--   DELETE FROM audit_log
--   WHERE entity_name = 'booking'
--     AND ((new_value->>'event_id')::int IN (SELECT event_id FROM event WHERE event_name LIKE '[BENCHMARK]%')
--       OR (old_value->>'event_id')::int IN (SELECT event_id FROM event WHERE event_name LIKE '[BENCHMARK]%'));
--   DELETE FROM booking
--   WHERE event_id IN (SELECT event_id FROM event WHERE event_name LIKE '[BENCHMARK]%');
--   DELETE FROM audit_log
--   WHERE entity_name = 'booking'
--     AND (old_value->>'event_id')::int IN (SELECT event_id FROM event WHERE event_name LIKE '[BENCHMARK]%');
--   DELETE FROM event WHERE event_name LIKE '[BENCHMARK]%';
--   ANALYZE;
-- ============================================================================
