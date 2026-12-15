const express = require('express');
const pool = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handlePgError, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

const AUDIT_ACTIONS = ['INSERT', 'UPDATE', 'DELETE'];

/**
 * GET /api/audit-logs
 * Admin-only access to the audit_log table populated by booking & approval triggers.
 */
router.get('/', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  const { entity_name, record_id, action, limit = '50' } = req.query;
  const conditions = [];
  const params = [];

  if (entity_name) {
    params.push(entity_name.trim());
    conditions.push(`al.entity_name = $${params.length}`);
  }

  if (record_id !== undefined) {
    const parsedRecordId = parsePositiveInt(record_id);
    if (!parsedRecordId) {
      return res.status(400).json({ error: 'record_id must be a positive integer.' });
    }
    params.push(parsedRecordId);
    conditions.push(`al.record_id = $${params.length}`);
  }

  if (action) {
    if (!AUDIT_ACTIONS.includes(action)) {
      return res.status(400).json({
        error: `Invalid action. Allowed: ${AUDIT_ACTIONS.join(', ')}.`,
      });
    }
    params.push(action);
    conditions.push(`al.action = $${params.length}`);
  }

  const parsedLimit = parsePositiveInt(limit);
  if (!parsedLimit || parsedLimit > 200) {
    return res.status(400).json({ error: 'limit must be an integer between 1 and 200.' });
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(parsedLimit);

  try {
    const { rows } = await pool.query(
      `SELECT al.audit_id,
              al.user_id,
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
       ${whereClause}
       ORDER BY al.timestamp DESC, al.audit_id DESC
       LIMIT $${params.length}`,
      params
    );
    return res.status(200).json({ audit_logs: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch audit logs.');
  }
});

module.exports = router;
