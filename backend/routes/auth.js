const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const SALT_ROUNDS = 10;
const SELF_REGISTER_ROLES = ['CLUB_MEMBER', 'FACULTY'];

function signUserToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }

  return jwt.sign(
    {
      user_id: user.user_id,
      email: user.email,
      name: user.name,
      role: user.role,
      dept_id: user.dept_id,
      is_super_admin: Boolean(user.is_super_admin),
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

/**
 * POST /api/auth/register
 * Registers a new CLUB_MEMBER or FACULTY user in app_user.
 */
router.post('/register', async (req, res) => {
  const { name, email, password, role = 'CLUB_MEMBER', dept_id } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email is required.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const parsedDeptId = Number(dept_id);
  if (!Number.isInteger(parsedDeptId) || parsedDeptId <= 0) {
    return res.status(400).json({ error: 'A valid positive integer dept_id is required.' });
  }

  if (role === 'ADMIN') {
    return res.status(403).json({
      error: 'Cannot self-register with ADMIN role.',
    });
  }

  if (!SELF_REGISTER_ROLES.includes(role)) {
    return res.status(400).json({
      error: `Invalid role. Allowed roles for registration: ${SELF_REGISTER_ROLES.join(', ')}.`,
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  try {
    const deptCheck = await pool.query(
      `SELECT dept_id, name AS dept_name, type AS dept_type
       FROM department_club
       WHERE dept_id = $1`,
      [parsedDeptId]
    );
    if (deptCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Referenced department/club (dept_id) does not exist.' });
    }

    const existingUser = await pool.query(
      'SELECT user_id FROM app_user WHERE LOWER(email) = $1',
      [normalizedEmail]
    );
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const { rows } = await pool.query(
      `INSERT INTO app_user (name, email, password_hash, role, dept_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING user_id, name, email, role, dept_id`,
      [trimmedName, normalizedEmail, passwordHash, role, parsedDeptId]
    );

    const createdUser = {
      ...rows[0],
      dept_name: deptCheck.rows[0].dept_name,
      dept_type: deptCheck.rows[0].dept_type,
      is_super_admin: false,
    };

    const token = signUserToken(createdUser);

    return res.status(201).json({
      token,
      user: createdUser,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to register user.' });
  }
});

/**
 * POST /api/auth/login
 * Authenticates an existing user (CLUB_MEMBER, FACULTY, or ADMIN) and returns a JWT.
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const { rows } = await pool.query(
      `SELECT u.user_id,
              u.name,
              u.email,
              u.password_hash,
              u.role,
              u.dept_id,
              d.name AS dept_name,
              d.type AS dept_type,
              COALESCE(a.is_super_admin, FALSE) AS is_super_admin
       FROM app_user u
       JOIN department_club d ON u.dept_id = d.dept_id
       LEFT JOIN admin a ON u.user_id = a.user_id
       WHERE LOWER(u.email) = $1`,
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const dbUser = rows[0];
    const passwordMatches = await bcrypt.compare(password, dbUser.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = {
      user_id: dbUser.user_id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      dept_id: dbUser.dept_id,
      dept_name: dbUser.dept_name,
      dept_type: dbUser.dept_type,
      is_super_admin: dbUser.is_super_admin,
    };

    const token = signUserToken(user);

    return res.status(200).json({
      token,
      user,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Failed to authenticate user.' });
  }
});

/**
 * GET /api/auth/me
 * Returns the authenticated user's claims from the verified JWT.
 */
router.get('/me', authenticateToken, (req, res) => {
  return res.status(200).json({ user: req.user });
});

module.exports = router;
