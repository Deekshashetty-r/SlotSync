const express = require('express');
const pool = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handlePgError, sendFunctionFailure, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

router.use(authenticateToken, requireRole('ADMIN'));

/**
 * GET /api/admin/queue
 * Reads ranked pending requests from v_pending_queue (scoped for non-super-admins).
 */
router.get('/queue', async (req, res) => {
  const params = [];
  let whereClause = '';

  if (!req.user.is_super_admin) {
    params.push(req.user.dept_id);
    whereClause = 'WHERE managed_by_dept_id = $1';
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM v_pending_queue ${whereClause}`,
      params
    );

    const enriched = await Promise.all(
      rows.map(async (item) => {
        if (item.conflict_status !== 'PREEMPTION_REQUIRED') {
          return { ...item, suggested_alternatives: [] };
        }
        const altRes = await pool.query(
          `SELECT venue_id, venue_name, venue_type, capacity, location
           FROM get_alternatives($1, $2::timestamptz, $3::timestamptz, $4)`,
          [item.venue_id, item.start_ts, item.end_ts, item.expected_attendees]
        );
        return { ...item, suggested_alternatives: altRes.rows };
      })
    );

    return res.status(200).json({ queue: enriched });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch pending queue.');
  }
});

/**
 * POST /api/admin/bookings/:bookingId/approve
 * Approves a pending booking via approve_booking(), supporting preemption confirmation.
 */
router.post('/bookings/:bookingId/approve', async (req, res) => {
  const bookingId = parsePositiveInt(req.params.bookingId);
  if (!bookingId) {
    return res.status(400).json({ error: 'Invalid bookingId.' });
  }

  const { remarks = null, confirm_preemption = false } = req.body || {};

  try {
    const fnRes = await pool.query(
      'SELECT approve_booking($1, $2, $3, $4) AS result',
      [bookingId, req.user.user_id, remarks, Boolean(confirm_preemption)]
    );
    const payload = fnRes.rows[0].result;

    if (!payload.success) {
      return sendFunctionFailure(res, payload);
    }

    return res.status(200).json(payload);
  } catch (err) {
    return handlePgError(err, res, 'Failed to approve booking.');
  }
});

/**
 * POST /api/admin/bookings/:bookingId/reject
 * Rejects a pending booking via reject_booking().
 */
router.post('/bookings/:bookingId/reject', async (req, res) => {
  const bookingId = parsePositiveInt(req.params.bookingId);
  if (!bookingId) {
    return res.status(400).json({ error: 'Invalid bookingId.' });
  }

  const { remarks = null } = req.body || {};

  try {
    const fnRes = await pool.query(
      'SELECT reject_booking($1, $2, $3) AS result',
      [bookingId, req.user.user_id, remarks]
    );
    const payload = fnRes.rows[0].result;

    if (!payload.success) {
      return sendFunctionFailure(res, payload);
    }

    return res.status(200).json(payload);
  } catch (err) {
    return handlePgError(err, res, 'Failed to reject booking.');
  }
});

/**
 * GET /api/admin/audit-log
 * Returns audit_log rows with actor names for the Audit Log Viewer.
 */
router.get('/audit-log', async (req, res) => {
  const limitParam = req.query.limit !== undefined ? parsePositiveInt(req.query.limit) : 100;
  if (!limitParam || limitParam > 200) {
    return res.status(400).json({ error: 'limit must be an integer between 1 and 200.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT al.audit_id,
              al.user_id,
              u.name AS user_name,
              u.name AS actor_name,
              u.email AS actor_email,
              al.entity_name,
              al.record_id,
              al.action,
              al.old_value,
              al.new_value,
              al.timestamp
       FROM audit_log al
       LEFT JOIN app_user u ON al.user_id = u.user_id
       ORDER BY al.timestamp DESC, al.audit_id DESC
       LIMIT $1`,
      [limitParam]
    );
    return res.status(200).json({ audit_logs: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch audit logs.');
  }
});

/**
 * GET /api/admin/reports/utilization
 * Reads v_venue_utilization SQL view.
 */
router.get('/reports/utilization', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM v_venue_utilization');
    return res.status(200).json({ utilization: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch venue utilization report.');
  }
});

/**
 * GET /api/admin/reports/departments
 * Reads v_dept_usage SQL view.
 */
router.get('/reports/departments', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM v_dept_usage');
    return res.status(200).json({ departments: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch department usage report.');
  }
});

/**
 * GET /api/admin/reports/clashes
 * Runs the 4-table CTE + range-overlap + HAVING query for most-clashed slots.
 */
router.get('/reports/clashes', async (req, res) => {
  try {
    const { rows } = await pool.query(`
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
      ORDER BY total_clash_pairs DESC, hour_of_day ASC
    `);
    return res.status(200).json({ clashes: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch clash report.');
  }
});

module.exports = router;
