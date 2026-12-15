const express = require('express');
const pool = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handlePgError, sendFunctionFailure, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

/**
 * GET /api/approvals
 * Lists approval history (all for ADMIN; own bookings only for CLUB_MEMBER / FACULTY).
 */
router.get('/', authenticateToken, async (req, res) => {
  const isAdmin = req.user.role === 'ADMIN';
  const params = [];
  let whereClause = '';

  if (!isAdmin) {
    params.push(req.user.user_id);
    whereClause = 'WHERE b.user_id = $1';
  }

  try {
    const { rows } = await pool.query(
      `SELECT a.approval_id,
              a.booking_id,
              a.admin_id,
              au.name AS admin_name,
              a.approval_status,
              a.approval_timestamp,
              a.remarks,
              b.user_id AS requester_id,
              ru.name AS requester_name,
              v.venue_id,
              v.venue_name,
              e.event_name,
              b.start_ts,
              b.end_ts,
              b.status AS booking_status
       FROM approval a
       JOIN booking b ON a.booking_id = b.booking_id
       JOIN app_user au ON a.admin_id = au.user_id
       JOIN app_user ru ON b.user_id = ru.user_id
       JOIN venue v ON b.venue_id = v.venue_id
       JOIN event e ON b.event_id = e.event_id
       ${whereClause}
       ORDER BY a.approval_timestamp DESC`,
      params
    );
    return res.status(200).json({ approvals: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch approvals.');
  }
});

/**
 * GET /api/approvals/pending
 * Returns the priority-ordered queue of PENDING bookings managed by the admin.
 */
router.get('/pending', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  const params = [];
  let deptFilter = '';

  if (!req.user.is_super_admin) {
    params.push(req.user.dept_id);
    deptFilter = 'AND v.managed_by_dept_id = $1';
  }

  try {
    const { rows } = await pool.query(
      `SELECT b.booking_id,
              b.user_id,
              u.name AS requester_name,
              d.name AS requester_dept_name,
              b.venue_id,
              v.venue_name,
              v.managed_by_dept_id,
              b.event_id,
              e.event_name,
              e.event_type,
              ep.priority_level,
              ep.priority_name,
              b.start_ts,
              b.end_ts,
              b.expected_attendees,
              b.request_timestamp,
              b.status
       FROM booking b
       JOIN app_user u ON b.user_id = u.user_id
       JOIN department_club d ON u.dept_id = d.dept_id
       JOIN venue v ON b.venue_id = v.venue_id
       JOIN event e ON b.event_id = e.event_id
       JOIN event_priority ep ON e.priority_id = ep.priority_id
       WHERE b.status = 'PENDING'
         ${deptFilter}
       ORDER BY ep.priority_level ASC, b.request_timestamp ASC`,
      params
    );
    return res.status(200).json({ pending_bookings: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch pending approval queue.');
  }
});

/**
 * POST /api/approvals/:bookingId/approve
 * Approves a pending booking via approve_booking(), supporting preemption confirmation.
 */
router.post('/:bookingId/approve', authenticateToken, requireRole('ADMIN'), async (req, res) => {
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
 * POST /api/approvals/:bookingId/reject
 * Rejects a pending booking via reject_booking().
 */
router.post('/:bookingId/reject', authenticateToken, requireRole('ADMIN'), async (req, res) => {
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

module.exports = router;
