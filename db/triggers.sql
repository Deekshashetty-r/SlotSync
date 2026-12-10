-- ============================================================================
-- SlotSync: Database Triggers
-- File: db/triggers.sql
-- Owner: Member A
-- Covers: Past-date rejection, Audit logging (booking & approval), Notifications
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Past-Date Rejection Trigger (Safety net on booking)
-- Blocks any direct or indirect INSERT attempting to book a slot in the past.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_reject_past_booking()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.start_ts <= NOW() THEN
        RAISE EXCEPTION 'Cannot create a booking in the past (start_ts: %)', NEW.start_ts;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reject_past_booking ON booking;
CREATE TRIGGER trg_reject_past_booking
BEFORE INSERT ON booking
FOR EACH ROW
EXECUTE FUNCTION fn_reject_past_booking();


-- ----------------------------------------------------------------------------
-- 2. Audit Log Trigger (Tracks INSERT, UPDATE, DELETE on booking and approval)
-- Stores full JSONB snapshots of old and new row values in audit_log.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id   INT;
    v_record_id INT;
    v_old_val   JSONB;
    v_new_val   JSONB;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_old_val := NULL;
        v_new_val := to_jsonb(NEW);
    ELSIF TG_OP = 'UPDATE' THEN
        v_old_val := to_jsonb(OLD);
        v_new_val := to_jsonb(NEW);
    ELSIF TG_OP = 'DELETE' THEN
        v_old_val := to_jsonb(OLD);
        v_new_val := NULL;
    END IF;

    IF TG_TABLE_NAME = 'booking' THEN
        v_record_id := COALESCE(NEW.booking_id, OLD.booking_id);
        v_user_id   := COALESCE(NEW.user_id, OLD.user_id);
    ELSIF TG_TABLE_NAME = 'approval' THEN
        v_record_id := COALESCE(NEW.approval_id, OLD.approval_id);
        v_user_id   := COALESCE(NEW.admin_id, OLD.admin_id);
    END IF;

    INSERT INTO audit_log (user_id, entity_name, record_id, action, old_value, new_value)
    VALUES (v_user_id, TG_TABLE_NAME, v_record_id, TG_OP, v_old_val, v_new_val);

    RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_booking ON booking;
CREATE TRIGGER trg_audit_booking
AFTER INSERT OR UPDATE OR DELETE ON booking
FOR EACH ROW
EXECUTE FUNCTION fn_audit_log();

DROP TRIGGER IF EXISTS trg_audit_approval ON approval;
CREATE TRIGGER trg_audit_approval
AFTER INSERT OR UPDATE OR DELETE ON approval
FOR EACH ROW
EXECUTE FUNCTION fn_audit_log();


-- ----------------------------------------------------------------------------
-- 3. Auto-Notification Trigger (Fires when booking.status changes)
-- Notifies the booking owner on APPROVED, REJECTED, PREEMPTED, or CANCELLED.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_notify_booking_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_venue_name VARCHAR(100);
    v_message    TEXT;
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        SELECT venue_name
        INTO v_venue_name
        FROM venue
        WHERE venue_id = NEW.venue_id;

        v_message := CASE NEW.status
            WHEN 'APPROVED' THEN
                format('Your booking (#%s) for %s has been APPROVED.', NEW.booking_id, v_venue_name)
            WHEN 'REJECTED' THEN
                format('Your booking (#%s) for %s was REJECTED. Check remarks or view alternative venues.', NEW.booking_id, v_venue_name)
            WHEN 'PREEMPTED' THEN
                format('Your booking (#%s) for %s was PREEMPTED by a higher-priority event (Booking #%s). Please check suggested alternative venues.', NEW.booking_id, v_venue_name, NEW.preempted_by)
            WHEN 'CANCELLED' THEN
                format('Your booking (#%s) for %s has been CANCELLED.', NEW.booking_id, v_venue_name)
            ELSE
                format('Your booking (#%s) for %s status changed to %s.', NEW.booking_id, v_venue_name, NEW.status)
        END;

        INSERT INTO notification (user_id, message)
        VALUES (NEW.user_id, v_message);
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_booking_status ON booking;
CREATE TRIGGER trg_notify_booking_status
AFTER UPDATE OF status ON booking
FOR EACH ROW
EXECUTE FUNCTION fn_notify_booking_status_change();
