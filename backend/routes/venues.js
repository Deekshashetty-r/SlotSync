const express = require('express');
const pool = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handlePgError, parsePositiveInt } = require('../utils/dbError');

const router = express.Router();

const VENUE_TYPES = ['CLASSROOM', 'SEMINAR_HALL', 'LAB', 'AUDITORIUM'];
const AVAILABILITY_STATUSES = ['AVAILABLE', 'UNDER_MAINTENANCE'];

/**
 * GET /api/venues
 * Lists venues with optional filters: venue_type, availability_status, min_capacity,
 * managed_by_dept_id, plus optional date (YYYY-MM-DD), start_time (HH:MM), end_time (HH:MM)
 * for IST date/slot availability checks.
 */
router.get('/', authenticateToken, async (req, res) => {
  const {
    venue_type,
    availability_status,
    min_capacity,
    managed_by_dept_id,
    date,
    start_time,
    end_time,
  } = req.query;
  const conditions = [];
  const params = [];

  if (venue_type) {
    if (!VENUE_TYPES.includes(venue_type)) {
      return res.status(400).json({ error: `Invalid venue_type. Allowed: ${VENUE_TYPES.join(', ')}.` });
    }
    params.push(venue_type);
    conditions.push(`v.venue_type = $${params.length}`);
  }

  if (availability_status) {
    if (!AVAILABILITY_STATUSES.includes(availability_status)) {
      return res.status(400).json({
        error: `Invalid availability_status. Allowed: ${AVAILABILITY_STATUSES.join(', ')}.`,
      });
    }
    params.push(availability_status);
    conditions.push(`v.availability_status = $${params.length}`);
  }

  if (min_capacity !== undefined) {
    const minCap = parsePositiveInt(min_capacity);
    if (!minCap) {
      return res.status(400).json({ error: 'min_capacity must be a positive integer.' });
    }
    params.push(minCap);
    conditions.push(`v.capacity >= $${params.length}`);
  }

  if (managed_by_dept_id !== undefined) {
    const deptId = parsePositiveInt(managed_by_dept_id);
    if (!deptId) {
      return res.status(400).json({ error: 'managed_by_dept_id must be a positive integer.' });
    }
    params.push(deptId);
    conditions.push(`v.managed_by_dept_id = $${params.length}`);
  }

  const trimmedDate = typeof date === 'string' ? date.trim() : '';
  const trimmedStart = typeof start_time === 'string' ? start_time.trim() : '';
  const trimmedEnd = typeof end_time === 'string' ? end_time.trim() : '';

  if ((trimmedStart || trimmedEnd) && !trimmedDate) {
    return res.status(400).json({ error: 'date (YYYY-MM-DD) is required when filtering by time.' });
  }

  let dayStartTs = null;
  let slotStartMs = null;
  let slotEndMs = null;

  if (trimmedDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate) || Number.isNaN(Date.parse(`${trimmedDate}T00:00:00+05:30`))) {
      return res.status(400).json({ error: 'date must be a valid YYYY-MM-DD string.' });
    }
    dayStartTs = `${trimmedDate}T00:00:00+05:30`;

    if (trimmedStart && !/^\d{2}:\d{2}(:\d{2})?$/.test(trimmedStart)) {
      return res.status(400).json({ error: 'start_time must be in HH:MM format.' });
    }
    if (trimmedEnd && !/^\d{2}:\d{2}(:\d{2})?$/.test(trimmedEnd)) {
      return res.status(400).json({ error: 'end_time must be in HH:MM format.' });
    }

    if (trimmedStart && trimmedEnd) {
      const startNormalized = trimmedStart.length === 5 ? `${trimmedStart}:00` : trimmedStart;
      const endNormalized = trimmedEnd.length === 5 ? `${trimmedEnd}:00` : trimmedEnd;
      slotStartMs = Date.parse(`${trimmedDate}T${startNormalized}+05:30`);
      slotEndMs = Date.parse(`${trimmedDate}T${endNormalized}+05:30`);

      if (Number.isNaN(slotStartMs) || Number.isNaN(slotEndMs) || slotEndMs <= slotStartMs) {
        return res.status(400).json({ error: 'end_time must be after start_time.' });
      }
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const { rows } = await pool.query(
      `SELECT v.venue_id,
              v.venue_name,
              v.venue_type,
              v.capacity,
              v.location,
              v.availability_status,
              v.managed_by_dept_id,
              d.name AS managed_by_dept_name,
              d.type AS managed_by_dept_type
       FROM venue v
       JOIN department_club d ON v.managed_by_dept_id = d.dept_id
       ${whereClause}
       ORDER BY v.venue_id ASC`,
      params
    );

    if (!dayStartTs) {
      return res.status(200).json({ venues: rows });
    }

    const bookingsRes = await pool.query(
      `SELECT b.venue_id,
              b.start_ts,
              b.end_ts,
              e.event_name
       FROM booking b
       JOIN event e ON b.event_id = e.event_id
       WHERE b.status = 'APPROVED'
         AND tstzrange(b.start_ts, b.end_ts, '[)')
             && tstzrange($1::timestamptz, $1::timestamptz + INTERVAL '1 day', '[)')
       ORDER BY b.venue_id ASC, b.start_ts ASC`,
      [dayStartTs]
    );

    const bookedSlotsMap = new Map();
    for (const slot of bookingsRes.rows) {
      if (!bookedSlotsMap.has(slot.venue_id)) {
        bookedSlotsMap.set(slot.venue_id, []);
      }
      bookedSlotsMap.get(slot.venue_id).push({
        start_ts: slot.start_ts,
        end_ts: slot.end_ts,
        event_name: slot.event_name,
      });
    }

    const enrichedVenues = rows.map((v) => {
      const bookedSlots = bookedSlotsMap.get(v.venue_id) || [];
      let dateAvailability;

      if (v.availability_status === 'UNDER_MAINTENANCE') {
        dateAvailability = 'UNDER_MAINTENANCE';
      } else if (slotStartMs !== null && slotEndMs !== null) {
        const hasOverlap = bookedSlots.some(
          (s) => Date.parse(s.start_ts) < slotEndMs && Date.parse(s.end_ts) > slotStartMs
        );
        dateAvailability = hasOverlap ? 'BOOKED' : 'AVAILABLE';
      } else {
        dateAvailability = bookedSlots.length === 0 ? 'AVAILABLE' : 'PARTIALLY_BOOKED';
      }

      return {
        ...v,
        booked_slots: bookedSlots,
        date_availability: dateAvailability,
      };
    });

    return res.status(200).json({ venues: enrichedVenues });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch venues.');
  }
});

/**
 * GET /api/venues/availability
 * Reads live venue availability from the v_live_availability SQL view.
 */
router.get('/availability', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM v_live_availability');
    return res.status(200).json({ availability: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch live venue availability.');
  }
});

/**
 * GET /api/venues/:id/alternatives
 * Calls get_alternatives(p_venue_id, p_start_ts, p_end_ts, p_expected_attendees).
 */
router.get('/:id/alternatives', authenticateToken, async (req, res) => {
  const venueId = parsePositiveInt(req.params.id);
  if (!venueId) {
    return res.status(400).json({ error: 'Invalid venue id.' });
  }

  const { start_ts, end_ts, expected_attendees } = req.query;
  const attendees = parsePositiveInt(expected_attendees);

  if (!start_ts || !end_ts || !attendees) {
    return res.status(400).json({
      error: 'Query parameters start_ts, end_ts, and positive integer expected_attendees are required.',
    });
  }

  if (Number.isNaN(Date.parse(start_ts)) || Number.isNaN(Date.parse(end_ts))) {
    return res.status(400).json({ error: 'start_ts and end_ts must be valid ISO timestamps.' });
  }

  if (new Date(end_ts) <= new Date(start_ts)) {
    return res.status(400).json({ error: 'end_ts must be after start_ts.' });
  }

  try {
    const venueCheck = await pool.query('SELECT venue_id FROM venue WHERE venue_id = $1', [venueId]);
    if (venueCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }

    const { rows } = await pool.query(
      `SELECT venue_id, venue_name, venue_type, capacity, location
       FROM get_alternatives($1, $2::timestamptz, $3::timestamptz, $4)`,
      [venueId, start_ts, end_ts, attendees]
    );
    return res.status(200).json({ alternatives: rows });
  } catch (err) {
    return handlePgError(err, res, 'Failed to find alternative venues.');
  }
});

/**
 * GET /api/venues/:id
 * Fetches a single venue by id.
 */
router.get('/:id', authenticateToken, async (req, res) => {
  const venueId = parsePositiveInt(req.params.id);
  if (!venueId) {
    return res.status(400).json({ error: 'Invalid venue id.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT v.venue_id,
              v.venue_name,
              v.venue_type,
              v.capacity,
              v.location,
              v.availability_status,
              v.managed_by_dept_id,
              d.name AS managed_by_dept_name,
              d.type AS managed_by_dept_type
       FROM venue v
       JOIN department_club d ON v.managed_by_dept_id = d.dept_id
       WHERE v.venue_id = $1`,
      [venueId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }

    return res.status(200).json({ venue: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to fetch venue.');
  }
});

/**
 * POST /api/venues
 * Creates a new venue (ADMIN only; non-super-admins limited to their own department).
 */
router.post('/', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  const {
    venue_name,
    venue_type,
    capacity,
    location,
    availability_status = 'AVAILABLE',
    managed_by_dept_id,
  } = req.body || {};

  if (!venue_name || typeof venue_name !== 'string' || !venue_name.trim()) {
    return res.status(400).json({ error: 'venue_name is required.' });
  }
  if (!VENUE_TYPES.includes(venue_type)) {
    return res.status(400).json({ error: `venue_type must be one of: ${VENUE_TYPES.join(', ')}.` });
  }
  const parsedCapacity = parsePositiveInt(capacity);
  if (!parsedCapacity) {
    return res.status(400).json({ error: 'capacity must be a positive integer.' });
  }
  if (!location || typeof location !== 'string' || !location.trim()) {
    return res.status(400).json({ error: 'location is required.' });
  }
  if (!AVAILABILITY_STATUSES.includes(availability_status)) {
    return res.status(400).json({
      error: `availability_status must be one of: ${AVAILABILITY_STATUSES.join(', ')}.`,
    });
  }

  const targetDeptId =
    managed_by_dept_id !== undefined ? parsePositiveInt(managed_by_dept_id) : req.user.dept_id;
  if (!targetDeptId) {
    return res.status(400).json({ error: 'managed_by_dept_id must be a positive integer.' });
  }

  if (!req.user.is_super_admin && targetDeptId !== req.user.dept_id) {
    return res.status(403).json({
      error: 'Forbidden: non-super-admins can only create venues for their own department.',
    });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO venue (
         venue_name, venue_type, capacity, location, availability_status, managed_by_dept_id
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [venue_name.trim(), venue_type, parsedCapacity, location.trim(), availability_status, targetDeptId]
    );
    return res.status(201).json({ venue: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to create venue.');
  }
});

/**
 * Shared handler for PATCH /api/venues/:id and PUT /api/venues/:id.
 * Updates venue attributes or availability_status (ADMIN only; scoped by managing dept).
 */
async function updateVenueHandler(req, res) {
  const venueId = parsePositiveInt(req.params.id);
  if (!venueId) {
    return res.status(400).json({ error: 'Invalid venue id.' });
  }

  const { venue_name, venue_type, capacity, location, availability_status, managed_by_dept_id } =
    req.body || {};

  try {
    const existingRes = await pool.query('SELECT * FROM venue WHERE venue_id = $1', [venueId]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }
    const existing = existingRes.rows[0];

    if (!req.user.is_super_admin && existing.managed_by_dept_id !== req.user.dept_id) {
      return res.status(403).json({
        error: 'Forbidden: you can only update venues managed by your department.',
      });
    }

    const updates = [];
    const params = [];

    if (venue_name !== undefined) {
      if (typeof venue_name !== 'string' || !venue_name.trim()) {
        return res.status(400).json({ error: 'venue_name must be a non-empty string.' });
      }
      params.push(venue_name.trim());
      updates.push(`venue_name = $${params.length}`);
    }

    if (venue_type !== undefined) {
      if (!VENUE_TYPES.includes(venue_type)) {
        return res.status(400).json({ error: `Invalid venue_type. Allowed: ${VENUE_TYPES.join(', ')}.` });
      }
      params.push(venue_type);
      updates.push(`venue_type = $${params.length}`);
    }

    if (capacity !== undefined) {
      const parsedCapacity = parsePositiveInt(capacity);
      if (!parsedCapacity) {
        return res.status(400).json({ error: 'capacity must be a positive integer.' });
      }
      params.push(parsedCapacity);
      updates.push(`capacity = $${params.length}`);
    }

    if (location !== undefined) {
      if (typeof location !== 'string' || !location.trim()) {
        return res.status(400).json({ error: 'location must be a non-empty string.' });
      }
      params.push(location.trim());
      updates.push(`location = $${params.length}`);
    }

    if (availability_status !== undefined) {
      if (!AVAILABILITY_STATUSES.includes(availability_status)) {
        return res.status(400).json({
          error: `Invalid availability_status. Allowed: ${AVAILABILITY_STATUSES.join(', ')}.`,
        });
      }
      params.push(availability_status);
      updates.push(`availability_status = $${params.length}`);
    }

    if (managed_by_dept_id !== undefined) {
      const deptId = parsePositiveInt(managed_by_dept_id);
      if (!deptId) {
        return res.status(400).json({ error: 'managed_by_dept_id must be a positive integer.' });
      }
      if (!req.user.is_super_admin && deptId !== req.user.dept_id) {
        return res.status(403).json({
          error: 'Forbidden: only super admins can reassign venue management to another department.',
        });
      }
      params.push(deptId);
      updates.push(`managed_by_dept_id = $${params.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'At least one updatable field is required.' });
    }

    params.push(venueId);
    const { rows } = await pool.query(
      `UPDATE venue SET ${updates.join(', ')} WHERE venue_id = $${params.length} RETURNING *`,
      params
    );
    return res.status(200).json({ venue: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to update venue.');
  }
}

router.patch('/:id', authenticateToken, requireRole('ADMIN'), updateVenueHandler);
router.put('/:id', authenticateToken, requireRole('ADMIN'), updateVenueHandler);

/**
 * PATCH /api/venues/:id/maintenance
 * Toggles or sets a venue's availability_status (AVAILABLE / UNDER_MAINTENANCE).
 */
router.patch('/:id/maintenance', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  const venueId = parsePositiveInt(req.params.id);
  if (!venueId) {
    return res.status(400).json({ error: 'Invalid venue id.' });
  }

  const { availability_status } = req.body || {};
  if (!AVAILABILITY_STATUSES.includes(availability_status)) {
    return res.status(400).json({
      error: `Invalid availability_status. Allowed: ${AVAILABILITY_STATUSES.join(', ')}.`,
    });
  }

  try {
    const existingRes = await pool.query(
      'SELECT venue_id, managed_by_dept_id FROM venue WHERE venue_id = $1',
      [venueId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }
    if (!req.user.is_super_admin && existingRes.rows[0].managed_by_dept_id !== req.user.dept_id) {
      return res.status(403).json({
        error: 'Forbidden: you can only update venues managed by your department.',
      });
    }

    const { rows } = await pool.query(
      'UPDATE venue SET availability_status = $1 WHERE venue_id = $2 RETURNING *',
      [availability_status, venueId]
    );
    return res.status(200).json({ venue: rows[0] });
  } catch (err) {
    return handlePgError(err, res, 'Failed to update venue maintenance status.');
  }
});

/**
 * DELETE /api/venues/:id
 * Deletes a venue (ADMIN only; 409 if referenced by bookings).
 */
router.delete('/:id', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  const venueId = parsePositiveInt(req.params.id);
  if (!venueId) {
    return res.status(400).json({ error: 'Invalid venue id.' });
  }

  try {
    const existingRes = await pool.query(
      'SELECT venue_id, managed_by_dept_id FROM venue WHERE venue_id = $1',
      [venueId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }
    if (!req.user.is_super_admin && existingRes.rows[0].managed_by_dept_id !== req.user.dept_id) {
      return res.status(403).json({
        error: 'Forbidden: you can only delete venues managed by your department.',
      });
    }

    await pool.query('DELETE FROM venue WHERE venue_id = $1', [venueId]);
    return res.status(200).json({ message: 'Venue deleted successfully.', venue_id: venueId });
  } catch (err) {
    return handlePgError(err, res, 'Failed to delete venue.');
  }
});

module.exports = router;
