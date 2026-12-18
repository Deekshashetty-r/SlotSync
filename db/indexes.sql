-- ============================================================================
-- SlotSync: Performance Indexes (B-Tree, Composite & Partial)
-- File: db/indexes.sql
-- Note: Partial GiST exclusion index `no_overlapping_approved_bookings` already
--       exists on booking(venue_id, tstzrange(start_ts, end_ts, '[)'))
--       WHERE (status = 'APPROVED').
-- ============================================================================

SET TIME ZONE 'Asia/Kolkata';

-- 1. Live availability & venue schedule lookups (v_live_availability LATERAL subqueries)
CREATE INDEX IF NOT EXISTS idx_booking_approved_venue_time
    ON booking (venue_id, start_ts, end_ts)
    WHERE status = 'APPROVED';

-- 2. Venue + status + chronological lookups (calendar & filtered booking views)
CREATE INDEX IF NOT EXISTS idx_booking_venue_status_start
    ON booking (venue_id, status, start_ts ASC);

-- 3. Requester booking history ("My Bookings" sorted by start_ts)
CREATE INDEX IF NOT EXISTS idx_booking_user_start
    ON booking (user_id, start_ts DESC);

-- 4. Partial composite index for ranked pending approval queue (v_pending_queue)
CREATE INDEX IF NOT EXISTS idx_booking_pending_queue
    ON booking (venue_id, request_timestamp ASC, booking_id ASC)
    WHERE status = 'PENDING';

-- 5. Foreign-key index on event(priority_id) for priority-ordered queue joins
CREATE INDEX IF NOT EXISTS idx_event_priority_id
    ON event (priority_id);

-- 6. Approval history lookup per booking
CREATE INDEX IF NOT EXISTS idx_approval_booking_ts
    ON approval (booking_id, approval_timestamp DESC);

-- 7. Audit log reverse-chronological & entity-filtered viewer queries
CREATE INDEX IF NOT EXISTS idx_audit_log_ts_desc
    ON audit_log (timestamp DESC, audit_id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_entity_ts_desc
    ON audit_log (entity_name, timestamp DESC, audit_id DESC);

-- 8. Partial & composite indexes for notification feed and unread badge counts
CREATE INDEX IF NOT EXISTS idx_notification_unread_user
    ON notification (user_id, created_at DESC)
    WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_user_created
    ON notification (user_id, created_at DESC, notification_id DESC);
