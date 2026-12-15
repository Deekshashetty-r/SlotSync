const express = require('express');
const pool = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/dbError');

const router = express.Router();

/**
 * GET /api/users/departments
 * Lists all departments, clubs, and administration units (useful for registration/filtering).
 */
router.get('/departments', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT dept_id, name, type FROM department_club ORDER BY dept_id ASC'
    );
    return res.status(200).json({ departments: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch departments.');
  }
});

/**
 * GET /api/users/me
 * Fetches the authenticated user's full profile from PostgreSQL.
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.user_id,
              u.name,
              u.email,
              u.role,
              u.dept_id,
              d.name AS dept_name,
              d.type AS dept_type,
              COALESCE(a.is_super_admin, FALSE) AS is_super_admin
       FROM app_user u
       JOIN department_club d ON u.dept_id = d.dept_id
       LEFT JOIN admin a ON u.user_id = a.user_id
       WHERE u.user_id = $1`,
      [req.user.user_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.status(200).json({ user: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch user profile.');
  }
});

/**
 * GET /api/users
 * Admin-only listing of users (without password hashes).
 */
router.get('/', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.user_id,
              u.name,
              u.email,
              u.role,
              u.dept_id,
              d.name AS dept_name,
              d.type AS dept_type,
              COALESCE(a.is_super_admin, FALSE) AS is_super_admin
       FROM app_user u
       JOIN department_club d ON u.dept_id = d.dept_id
       LEFT JOIN admin a ON u.user_id = a.user_id
       ORDER BY u.user_id ASC`
    );
    return res.status(200).json({ users: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch users.');
  }
});

module.exports = router;
