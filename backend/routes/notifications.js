const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { handlePgError, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

/**
 * GET /api/notifications
 * Lists notifications for the authenticated user. Optional ?unread=true filter.
 */
router.get('/', authenticateToken, async (req, res) => {
  const unreadOnly = req.query.unread === 'true';
  const whereClause = unreadOnly
    ? 'WHERE user_id = $1 AND is_read = FALSE'
    : 'WHERE user_id = $1';

  try {
    const { rows } = await pool.query(
      `SELECT notification_id, user_id, message, is_read, created_at
       FROM notification
       ${whereClause}
       ORDER BY created_at DESC, notification_id DESC`,
      [req.user.user_id]
    );
    return res.status(200).json({ notifications: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch notifications.');
  }
});

/**
 * PATCH /api/notifications/read-all
 * Marks all notifications belonging to the authenticated user as read.
 */
router.patch('/read-all', authenticateToken, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE notification
       SET is_read = TRUE
       WHERE user_id = $1 AND is_read = FALSE`,
      [req.user.user_id]
    );
    return res.status(200).json({ updated_count: rowCount });
  } catch (err) {
    return handlePgError(err, res, 'Failed to mark notifications as read.');
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Marks a single notification as read (only if owned by the authenticated user).
 */
router.patch('/:id/read', authenticateToken, async (req, res) => {
  const notificationId = parsePositiveInt(req.params.id);
  if (!notificationId) {
    return res.status(400).json({ error: 'Invalid notification id.' });
  }

  try {
    const existing = await pool.query(
      'SELECT notification_id, user_id FROM notification WHERE notification_id = $1',
      [notificationId]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    if (existing.rows[0].user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden: cannot modify another user notification.' });
    }

    const { rows } = await pool.query(
      `UPDATE notification
       SET is_read = TRUE
       WHERE notification_id = $1
       RETURNING notification_id, user_id, message, is_read, created_at`,
      [notificationId]
    );
    return res.status(200).json({ notification: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to update notification.');
  }
});

module.exports = router;
