const express = require('express');
const pool = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handlePgError, sendFunctionFailure, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

const BOOKING_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'PREEMPTED', 'CANCELLED'];

/**
 * GET /api/bookings
 * Lists bookings with optional filters: status, venue_id, user_id, mine=true.
 */
router.get('/', authenticateToken, async (req, res) => {
  const { status, venue_id, user_id, mine } = req.query;
  const conditions = [];
  const params = [];

  if (status) {
    if (!BOOKING_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Allowed: ${BOOKING_STATUSES.join(', ')}.`,
      });
    }
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }

  if (venue_id !== undefined) {
    const parsedVenueId = parsePositiveInt(venue_id);
    if (!parsedVenueId) {
      return res.status(400).json({ error: 'venue_id must be a positive integer.' });
    }
    params.push(parsedVenueId);
    conditions.push(`b.venue_id = $${params.length}`);
  }

  if (mine === 'true') {
    params.push(req.user.user_id);
    conditions.push(`b.user_id = $${params.length}`);
  } else if (user_id !== undefined) {
    const parsedUserId = parsePositiveInt(user_id);
    if (!parsedUserId) {
      return res.status(400).json({ error: 'user_id must be a positive integer.' });
    }
    params.push(parsedUserId);
    conditions.push(`b.user_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const { rows } = await pool.query(
      `SELECT b.booking_id,
              b.user_id,
              u.name AS requester_name,
              u.role AS requester_role,
              d.name AS requester_dept_name,
              b.venue_id,
              v.venue_name,
              v.venue_type,
              v.capacity AS venue_capacity,
              b.event_id,
              e.event_name,
              e.event_type,
              ep.priority_level,
              ep.priority_name,
              b.start_ts,
              b.end_ts,
              b.expected_attendees,
              b.request_timestamp,
              b.status,
              b.preempted_by
       FROM booking b
       JOIN app_user u ON b.user_id = u.user_id
       JOIN department_club d ON u.dept_id = d.dept_id
       JOIN venue v ON b.venue_id = v.venue_id
       JOIN event e ON b.event_id = e.event_id
       JOIN event_priority ep ON e.priority_id = ep.priority_id
       ${whereClause}
       ORDER BY b.start_ts ASC, ep.priority_level ASC, b.request_timestamp ASC`,
      params
    );

    return res.status(200).json({ bookings: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch bookings.');
  }
});

/**
 * GET /api/bookings/:id
 * Fetches a single booking with venue, event, requester, and approval history.
 */
router.get('/:id', authenticateToken, async (req, res) => {
  const bookingId = parsePositiveInt(req.params.id);
  if (!bookingId) {
    return res.status(400).json({ error: 'Invalid booking id.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT b.booking_id,
              b.user_id,
              u.name AS requester_name,
              u.email AS requester_email,
              u.role AS requester_role,
              d.name AS requester_dept_name,
              b.venue_id,
              v.venue_name,
              v.venue_type,
              v.capacity AS venue_capacity,
              v.managed_by_dept_id,
              b.event_id,
              e.event_name,
              e.event_type,
              e.description AS event_description,
              ep.priority_level,
              ep.priority_name,
              b.start_ts,
              b.end_ts,
              b.expected_attendees,
              b.request_timestamp,
              b.status,
              b.preempted_by
       FROM booking b
       JOIN app_user u ON b.user_id = u.user_id
       JOIN department_club d ON u.dept_id = d.dept_id
       JOIN venue v ON b.venue_id = v.venue_id
       JOIN event e ON b.event_id = e.event_id
       JOIN event_priority ep ON e.priority_id = ep.priority_id
       WHERE b.booking_id = $1`,
      [bookingId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    const approvalsRes = await pool.query(
      `SELECT a.approval_id,
              a.admin_id,
              u.name AS admin_name,
              a.approval_status,
              a.approval_timestamp,
              a.remarks
       FROM approval a
       JOIN app_user u ON a.admin_id = u.user_id
       WHERE a.booking_id = $1
       ORDER BY a.approval_timestamp DESC`,
      [bookingId]
    );

    return res.status(200).json({
      booking: rows[0],
      approvals: approvalsRes.rows,
    });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch booking details.');
  }
});

/**
 * POST /api/bookings
 * Submits a booking request via Member A's request_booking() stored function.
 * Accepts either event_id or inline event details (event_name, event_type, priority_id).
 */
router.post(
  '/',
  authenticateToken,
  requireRole('CLUB_MEMBER', 'FACULTY', 'ADMIN'),
  async (req, res) => {
    const {
      venue_id,
      event_id,
      event_name,
      event_type,
      description = null,
      priority_id,
      start_ts,
      end_ts,
      expected_attendees,
    } = req.body || {};

    const parsedVenueId = parsePositiveInt(venue_id);
    const parsedAttendees = parsePositiveInt(expected_attendees);

    if (!parsedVenueId || !start_ts || !end_ts || !parsedAttendees) {
      return res.status(400).json({
        error: 'venue_id, start_ts, end_ts, and positive integer expected_attendees are required.',
      });
    }

    if (Number.isNaN(Date.parse(start_ts)) || Number.isNaN(Date.parse(end_ts))) {
      return res.status(400).json({ error: 'start_ts and end_ts must be valid ISO timestamps.' });
    }

    let resolvedEventId = event_id !== undefined ? parsePositiveInt(event_id) : null;
    if (event_id !== undefined && !resolvedEventId) {
      return res.status(400).json({ error: 'event_id must be a positive integer.' });
    }

    if (!resolvedEventId) {
      const parsedPriorityId = parsePositiveInt(priority_id);
      if (
        !event_name ||
        typeof event_name !== 'string' ||
        !event_name.trim() ||
        !event_type ||
        typeof event_type !== 'string' ||
        !event_type.trim() ||
        !parsedPriorityId
      ) {
        return res.status(400).json({
          error:
            'Provide either event_id or inline event details (event_name, event_type, priority_id).',
        });
      }
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (!resolvedEventId) {
        const eventInsert = await client.query(
          `INSERT INTO event (event_name, event_type, description, priority_id)
           VALUES ($1, $2, $3, $4)
           RETURNING event_id`,
          [event_name.trim(), event_type.trim(), description, parsePositiveInt(priority_id)]
        );
        resolvedEventId = eventInsert.rows[0].event_id;
      }

      const fnRes = await client.query(
        `SELECT request_booking($1, $2, $3, $4::timestamptz, $5::timestamptz, $6) AS result`,
        [req.user.user_id, parsedVenueId, resolvedEventId, start_ts, end_ts, parsedAttendees]
      );

      const payload = fnRes.rows[0].result;
      if (!payload.success) {
        await client.query('ROLLBACK');
        return sendFunctionFailure(res, payload);
      }

      const createdBooking = await client.query(
        'SELECT * FROM booking WHERE booking_id = $1',
        [payload.booking_id]
      );

      await client.query('COMMIT');
      return res.status(201).json({
        ...payload,
        booking: createdBooking.rows[0],
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return handlePgError(err, res, 'Failed to submit booking request.');
    } finally {
      client.release();
    }
  }
);

/**
 * POST /api/bookings/:id/cancel
 * Cancels a PENDING or APPROVED booking via Member A's cancel_booking() stored function.
 */
router.post('/:id/cancel', authenticateToken, async (req, res) => {
  const bookingId = parsePositiveInt(req.params.id);
  if (!bookingId) {
    return res.status(400).json({ error: 'Invalid booking id.' });
  }

  try {
    const fnRes = await pool.query(
      'SELECT cancel_booking($1, $2) AS result',
      [bookingId, req.user.user_id]
    );
    const payload = fnRes.rows[0].result;

    if (!payload.success) {
      return sendFunctionFailure(res, payload);
    }

    return res.status(200).json(payload);
  } catch (err) {
    return handlePgError(err, res, 'Failed to cancel booking.');
  }
});

module.exports = router;
