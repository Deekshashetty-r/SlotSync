# SlotSync — Benchmark & Database Verification Report

**Environment:** PostgreSQL 16.16 (`slotsync_db`, port `5434`, timezone `Asia/Kolkata`)  
**Dataset during benchmark:** `79` SJEC venues, `10,011` bookings (`10,000` synthetic `[BENCHMARK]` rows + `11` live rows), `10,068` `audit_log` rows.  
**Post-benchmark state:** All `[BENCHMARK]` rows were removed and `ANALYZE` re-run; live database remains clean with `79` SJEC venues and `0` `[BENCHMARK]` rows.

---

## 1. `EXPLAIN (ANALYZE, BUFFERS)` — Before vs. After `db/indexes.sql`

### Summary Comparison

| Query | Workload | BEFORE Plan Node | BEFORE Time (ms) | AFTER Plan Node | AFTER Time (ms) | Speedup / Buffer Impact |
| :--- | :--- | :--- | ---: | :--- | ---: | :--- |
| **Q1** (`v_live_availability`) | Live status + next upcoming slot across 79 venues | `Bitmap Index Scan on no_overlapping_approved_bookings` → `Bitmap Heap Scan` (6,347 heap blocks) + `Sort (top-N heapsort)` | **21.012 ms** | `Index Scan using idx_booking_approved_venue_time` (no heap sort) | **4.769 ms** | **4.41× faster**; shared buffers `13,128` → `402` (~32.7× fewer) |
| **Q2** (`v_pending_queue`) | Ranked pending queue (`504` pending rows / `10,011` total) | `Seq Scan on booking b` (`Rows Removed by Filter: 9507`) | **35.761 ms** | `Bitmap Index Scan on idx_booking_pending_queue` → `Bitmap Heap Scan` (`0` rows filtered) | **30.145 ms** | Booking scan dropped `1.585 ms` → `0.904 ms`; 9,507 non-pending rows skipped |
| **Q3** (`audit_log` recent 50) | Latest 50 audit entries joined with `app_user` | `Seq Scan on audit_log al` (10,068 rows) + `Sort (top-N heapsort)` | **16.438 ms** | `Index Scan using idx_audit_log_ts_desc on audit_log al` + `Limit` (no sort) | **0.217 ms** | **75.75× faster**; shared buffers `482` → `20` (24.1× fewer) |

### Full Recorded Plans

#### Q1: `EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM v_live_availability;`

**BEFORE (`db/indexes.sql` not applied):**
```text
Nested Loop Left Join  (cost=129.42..19748.76 rows=79 width=223) (actual time=0.542..20.719 rows=79 loops=1)
  Buffers: shared hit=13127 read=1
  ->  Nested Loop Left Join  (cost=5.05..9921.98 rows=79 width=153) (actual time=0.264..9.051 rows=79 loops=1)
        Buffers: shared hit=6573 read=1
        ...
        ->  Bitmap Heap Scan on booking b  (cost=4.76..122.76 rows=1 width=20) (actual time=0.105..0.105 rows=0 loops=79)
              Recheck Cond: ((venue_id = v.venue_id) AND ((status)::text = 'APPROVED'::text))
              Filter: ((start_ts <= now()) AND (end_ts > now()))
              Rows Removed by Filter: 82
              Heap Blocks: exact=6347
              Buffers: shared hit=6553
              ->  Bitmap Index Scan on no_overlapping_approved_bookings  (cost=0.00..4.76 rows=82 width=0) (actual time=0.019..0.019 rows=82 loops=79)
                    Index Cond: (venue_id = v.venue_id)
  ->  Limit  (cost=124.37..124.38 rows=1 width=38) (actual time=0.146..0.146 rows=1 loops=79)
        ->  Sort  (cost=124.37..124.58 rows=82 width=38) (actual time=0.145..0.145 rows=1 loops=79)
              Sort Key: b_1.start_ts
              Sort Method: top-N heapsort  Memory: 25kB
              ->  Bitmap Heap Scan on booking b_1 ...
Planning Time: 4.068 ms
Execution Time: 21.012 ms
```

**AFTER (`idx_booking_approved_venue_time` applied):**
```text
Sort  (cost=1137.19..1137.39 rows=79 width=223) (actual time=4.639..4.653 rows=79 loops=1)
  Sort Key: v.venue_name
  Sort Method: quicksort  Memory: 39kB
  Buffers: shared hit=369 read=33
  ->  Nested Loop Left Join  (cost=11.02..1134.70 rows=79 width=223) (actual time=0.647..4.366 rows=79 loops=1)
        ...
        ->  Index Scan using idx_booking_approved_venue_time on booking b  (cost=0.29..8.31 rows=1 width=20) (actual time=0.029..0.029 rows=0 loops=79)
              Index Cond: ((venue_id = v.venue_id) AND (start_ts <= now()) AND (end_ts > now()))
        ->  Limit  (cost=0.29..3.59 rows=1 width=38) (actual time=0.012..0.012 rows=1 loops=79)
              ->  Index Scan using idx_booking_approved_venue_time on booking b_1  (cost=0.29..253.89 rows=82 width=12) (actual time=0.007..0.007 rows=1 loops=79)
                    Index Cond: ((venue_id = v.venue_id) AND (start_ts > now()))
Planning Time: 2.471 ms
Execution Time: 4.769 ms
```

#### Q2: `EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM v_pending_queue;`

**BEFORE:**
```text
Sort  (cost=5104.73..5105.99 rows=504 width=335) (actual time=33.799..33.845 rows=504 loops=1)
  Buffers: shared hit=1366
  ...
  ->  Seq Scan on booking b  (cost=0.00..248.14 rows=504 width=44) (actual time=0.012..1.585 rows=504 loops=1)
        Filter: ((status)::text = 'PENDING'::text)
        Rows Removed by Filter: 9507
        Buffers: shared hit=123
Planning Time: 2.969 ms
Execution Time: 35.761 ms
```

**AFTER (`idx_booking_pending_queue` partial index applied):**
```text
Sort  (cost=5008.81..5010.07 rows=504 width=335) (actual time=29.667..29.733 rows=504 loops=1)
  Buffers: shared hit=1366 read=4
  ...
  ->  Bitmap Heap Scan on booking b  (cost=22.92..152.22 rows=504 width=44) (actual time=0.539..0.904 rows=504 loops=1)
        Recheck Cond: ((status)::text = 'PENDING'::text)
        Heap Blocks: exact=123
        Buffers: shared hit=123 read=4
        ->  Bitmap Index Scan on idx_booking_pending_queue  (cost=0.00..22.79 rows=504 width=0) (actual time=0.507..0.508 rows=504 loops=1)
Planning Time: 2.530 ms
Execution Time: 30.145 ms
```

#### Q3: Recent Audit Log Fetch (`ORDER BY timestamp DESC, audit_id DESC LIMIT 50`)

**BEFORE:**
```text
Limit  (cost=954.99..955.11 rows=50 width=57) (actual time=16.372..16.388 rows=50 loops=1)
  Buffers: shared hit=482
  ->  Sort  (cost=954.99..980.16 rows=10068 width=57) (actual time=16.368..16.377 rows=50 loops=1)
        Sort Key: al."timestamp" DESC, al.audit_id DESC
        Sort Method: top-N heapsort  Memory: 37kB
        ->  Hash Left Join  (cost=1.23..620.54 rows=10068 width=57) (actual time=0.202..7.714 rows=10068 loops=1)
              ->  Seq Scan on audit_log al  (cost=0.00..581.68 rows=10068 width=35) (actual time=0.015..2.347 rows=10068 loops=1)
Planning Time: 0.469 ms
Execution Time: 16.438 ms
```

**AFTER (`idx_audit_log_ts_desc` applied):**
```text
Limit  (cost=0.43..8.72 rows=50 width=57) (actual time=0.076..0.174 rows=50 loops=1)
  Buffers: shared hit=18 read=2
  ->  Nested Loop Left Join  (cost=0.43..1670.32 rows=10068 width=57) (actual time=0.074..0.164 rows=50 loops=1)
        ->  Index Scan using idx_audit_log_ts_desc on audit_log al  (cost=0.29..1429.31 rows=10068 width=35) (actual time=0.060..0.078 rows=50 loops=1)
              Buffers: shared hit=4 read=2
        ->  Memoize  (cost=0.15..0.16 rows=1 width=26) (actual time=0.001..0.001 rows=1 loops=50)
              Hits: 43  Misses: 7
Planning Time: 0.502 ms
Execution Time: 0.217 ms
```

---

## 2. Database Integrity & Security Tests (Rolled-Back Transactions)

All tests below were executed inside `BEGIN ... ROLLBACK` transactions on `Room 3101` (`venue_id = 171`) against `slotsync_db`.

### a) Preemption Rules (`request_booking` & `approve_booking`)

1. **Allowed Preemption (`> 48h` away, strictly higher priority P1 vs approved P4):**
   - Initial P4 approval (`booking_id = 10028`):
     `{"status":"APPROVED","message":"Booking approved successfully.","success":true,"booking_id":10028,"preempted_booking_ids":[]}`
   - Admin approves P1 (`booking_id = 10029`) with `p_confirm_preemption = FALSE`:
     `{"message":"This approval will preempt an existing lower-priority booking. Please confirm preemption.","success":false,"conflicting_booking_ids":[10028],"requires_preemption_confirmation":true}`
   - Admin confirms with `p_confirm_preemption = TRUE`:
     `{"status":"APPROVED","message":"Booking approved and lower-priority booking(s) preempted.","success":true,"booking_id":10029,"preempted_booking_ids":[10028]}`
   - Bumped booking row state:
     `{ booking_id: 10028, status: 'PREEMPTED', preempted_by: 10029 }`

2. **Blocked Preemption (`<= 48h` lock window, +12h from `NOW()`):**
   - `request_booking()` result:
     `{"message":"Slot is already approved for an equal/higher priority event or is within the 48-hour lock window.","success":false}`
   - `approve_booking(..., p_confirm_preemption = TRUE)` on a pending P1 row in the same window:
     `{"message":"Cannot approve: Overlaps an equal/higher priority booking or is within the 48-hour lock window.","success":false}`

3. **Blocked Preemption (Equal / lower priority P2 vs approved P1, `> 48h` out):**
   - `request_booking()` result:
     `{"message":"Slot is already approved for an equal/higher priority event or is within the 48-hour lock window.","success":false}`
   - `approve_booking(..., p_confirm_preemption = TRUE)` on a pending P2 row:
     `{"message":"Cannot approve: Overlaps an equal/higher priority booking or is within the 48-hour lock window.","success":false}`

### b) Restricted DB Role Direct Mutation Check (`db/roles.sql`)

Executing `SET LOCAL ROLE <role>; UPDATE booking SET status = 'APPROVED' WHERE booking_id = 14;` directly:

- `club_role`: `SQLSTATE 42501 - permission denied for table booking`
- `faculty_role`: `SQLSTATE 42501 - permission denied for table booking`
- `admin_role`: `SQLSTATE 42501 - permission denied for table booking`

*(All booking state transitions are forced through `SECURITY DEFINER` stored functions.)*

### c) Back-to-Back `[)` Range vs. Overlapping Slot (`no_overlapping_approved_bookings`)

Testing half-open range `tstzrange(start_ts, end_ts, '[)')` on `Room 3101`:

- **Slot 1 (`10:00–11:00`, `APPROVED`):** `ALLOWED (booking_id=10034)`
- **Slot 2 (`11:00–12:00`, `APPROVED`):** `ALLOWED (booking_id=10035)` — back-to-back boundary `11:00` permitted by `[)`
- **Slot 3 (`10:30–11:30`, `APPROVED`):** `REJECTED -> SQLSTATE 23P01 - conflicting key value violates exclusion constraint "no_overlapping_approved_bookings"`
