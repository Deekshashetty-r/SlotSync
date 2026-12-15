/**
 * Maps PostgreSQL driver/trigger/constraint errors into HTTP status codes and clean messages.
 */
function handlePgError(err, res, context = 'Database operation failed.') {
  const code = err && err.code;
  const message = (err && err.message) || context;

  // 23P01: exclusion_violation (e.g. no_overlapping_approved_bookings)
  if (code === '23P01') {
    return res.status(409).json({
      error: 'Time slot conflicts with an already approved booking for this venue.',
      code,
    });
  }

  // 23505: unique_violation
  if (code === '23505') {
    return res.status(409).json({
      error: 'A record with these unique details already exists.',
      detail: err.detail || undefined,
      code,
    });
  }

  // 23001: restrict_violation (ON DELETE RESTRICT), 23503: foreign_key_violation
  if (code === '23001') {
    return res.status(409).json({
      error: 'Cannot modify or delete record because it is referenced by existing records.',
      detail: err.detail || undefined,
      code,
    });
  }

  if (code === '23503') {
    const isDeleteRestrict = /still referenced/i.test(err.detail || '') || /delete/i.test(message);
    return res.status(isDeleteRestrict ? 409 : 400).json({
      error: isDeleteRestrict
        ? 'Cannot delete record because it is referenced by existing bookings or users.'
        : 'Referenced foreign key record does not exist.',
      detail: err.detail || undefined,
      code,
    });
  }

  // 23514: check_violation, 23502: not_null_violation, 22P02/22007/22008: invalid input/timestamp
  if (
    code === '23514' ||
    code === '23502' ||
    code === '22P02' ||
    code === '22007' ||
    code === '22008' ||
    code === '22001'
  ) {
    return res.status(400).json({
      error: 'Invalid input or constraint validation failed.',
      detail: err.constraint || message,
      code,
    });
  }

  // P0001: PL/pgSQL RAISE EXCEPTION (e.g. trg_reject_past_booking)
  if (code === 'P0001') {
    if (/unauthorized/i.test(message)) {
      return res.status(403).json({ error: message, code });
    }
    if (/not found/i.test(message)) {
      return res.status(404).json({ error: message, code });
    }
    return res.status(400).json({ error: message, code });
  }

  // 42501: insufficient_privilege
  if (code === '42501') {
    return res.status(403).json({
      error: 'Forbidden: database role lacks permission for this action.',
      code,
    });
  }

  console.error(context, err);
  return res.status(500).json({ error: context });
}

/**
 * Translates JSONB { success: false, ... } responses from Member A's stored functions
 * into HTTP 400, 403, 404, or 409 responses.
 */
function sendFunctionFailure(res, result) {
  const message = (result && result.message) || 'Operation rejected by database rules.';

  if (result && result.requires_preemption_confirmation) {
    return res.status(409).json({
      error: message,
      requires_preemption_confirmation: true,
      conflicting_booking_ids: result.conflicting_booking_ids || [],
    });
  }

  if (/^unauthorized:/i.test(message)) {
    return res.status(403).json({ error: message });
  }

  if (/\bnot found\b/i.test(message)) {
    return res.status(404).json({ error: message });
  }

  if (
    /(overlaps|already approved|48-hour|maintenance|only pending|cannot cancel)/i.test(message)
  ) {
    return res.status(409).json({ error: message });
  }

  return res.status(400).json({ error: message });
}

/**
 * Parses a positive integer route or body parameter; returns null when invalid.
 */
function parsePositiveInt(value) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

module.exports = {
  handlePgError,
  sendFunctionFailure,
  parsePositiveInt,
};
