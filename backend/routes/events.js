const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { handlePgError, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

/**
 * GET /api/events/priorities
 * Lists all event priority tiers (1-4).
 */
router.get('/priorities', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT priority_id, priority_name, priority_level FROM event_priority ORDER BY priority_level ASC'
    );
    return res.status(200).json({ priorities: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch event priorities.');
  }
});

/**
 * GET /api/events
 * Lists events with their priority metadata.
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT e.event_id,
              e.event_name,
              e.event_type,
              e.description,
              e.priority_id,
              ep.priority_name,
              ep.priority_level
       FROM event e
       JOIN event_priority ep ON e.priority_id = ep.priority_id
       ORDER BY ep.priority_level ASC, e.event_id DESC`
    );
    return res.status(200).json({ events: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch events.');
  }
});

/**
 * POST /api/events
 * Creates a new event prior to requesting a booking (available to all authenticated roles).
 */
router.post('/', authenticateToken, async (req, res) => {
  const { event_name, event_type, description = null, priority_id } = req.body || {};

  if (!event_name || typeof event_name !== 'string' || !event_name.trim()) {
    return res.status(400).json({ error: 'event_name is required.' });
  }
  if (!event_type || typeof event_type !== 'string' || !event_type.trim()) {
    return res.status(400).json({ error: 'event_type is required.' });
  }

  const parsedPriorityId = parsePositiveInt(priority_id);
  if (!parsedPriorityId) {
    return res.status(400).json({ error: 'priority_id must be a positive integer.' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO event (event_name, event_type, description, priority_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [event_name.trim(), event_type.trim(), description, parsedPriorityId]
    );
    return res.status(201).json({ event: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to create event.');
  }
});

module.exports = router;
