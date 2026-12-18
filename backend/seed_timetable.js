const bcrypt = require('bcrypt');
const pool = require('./db');

const SALT_ROUNDS = 10;
const SYSTEM_EMAIL = 'timetable@slotsync.edu';
const SYSTEM_PASSWORD = 'Password@123';
const START_DATE = '2026-12-18';
const END_DATE = '2027-02-18';
const IST_OFFSET = '+05:30';

function getDates() {
  const start = new Date(`${START_DATE}T00:00:00Z`);
  const end = new Date(`${END_DATE}T00:00:00Z`);
  const dates = [];

  for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    dates.push({
      date: date.toISOString().slice(0, 10),
      dayOfWeek: date.getUTCDay(),
      weekIndex: Math.floor((date.getTime() - start.getTime()) / (7 * 24 * 60 * 60 * 1000)),
    });
  }

  return dates;
}

function makeSlot(date, startHour, endHour) {
  const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00:00`;
  return {
    start_ts: `${date}T${formatHour(startHour)}${IST_OFFSET}`,
    end_ts: `${date}T${formatHour(endHour)}${IST_OFFSET}`,
  };
}

function buildVenueSlots(venue, day, date) {
  const slots = [];

  if (day.dayOfWeek === 0 || (day.dayOfWeek === 6 && date.getUTCDate() <= 14)) {
    return slots;
  }

  if (day.dayOfWeek === 6) {
    const participation = (venue.venue_id * 37 + day.weekIndex * 17) % 100;
    const attendanceRate = venue.venue_type === 'CLASSROOM' ? 60 : 35;
    if (participation < attendanceRate) {
      const shortSession = (venue.venue_id + day.weekIndex) % 4 === 0;
      slots.push(makeSlot(day.date, 9, shortSession ? 11 : 12));
    }
    return slots;
  }

  const weekday = day.dayOfWeek - 1;
  const pattern = venue.venue_id + weekday + day.weekIndex;

  if (venue.venue_type === 'CLASSROOM') {
    if (pattern % 5 !== 0) {
      const morningEnd = pattern % 7 === 0 ? 11 : 12;
      slots.push(makeSlot(day.date, 9, morningEnd));
    }

    switch (pattern % 4) {
      case 1:
        slots.push(makeSlot(day.date, 13, 15));
        break;
      case 2:
        slots.push(makeSlot(day.date, 13, 16));
        break;
      case 3:
        slots.push(makeSlot(day.date, 13, 17));
        break;
      default:
        break;
    }
    return slots;
  }

  if (pattern % 5 < 3) {
    const morningEnd = pattern % 2 === 0 ? 12 : 11;
    slots.push(makeSlot(day.date, 9, morningEnd));
  }

  const afternoonPattern = (venue.venue_id * 2 + weekday + day.weekIndex) % 5;
  if (afternoonPattern < 3) {
    if (afternoonPattern === 0) {
      slots.push(makeSlot(day.date, 13, 15));
    } else if (afternoonPattern === 1) {
      slots.push(makeSlot(day.date, 13, 16));
    } else {
      slots.push(makeSlot(day.date, 14, 17));
    }
  }

  return slots;
}

async function getOrCreateEvent(client, priorityId, eventName, eventType, description) {
  const existing = await client.query(
    `SELECT event_id
     FROM event
     WHERE event_name = $1 AND event_type = $2 AND priority_id = $3
     ORDER BY event_id
     LIMIT 1`,
    [eventName, eventType, priorityId]
  );
  if (existing.rows.length > 0) return existing.rows[0].event_id;

  const inserted = await client.query(
    `INSERT INTO event (event_name, event_type, description, priority_id)
     VALUES ($1, $2, $3, $4)
     RETURNING event_id`,
    [eventName, eventType, description, priorityId]
  );
  return inserted.rows[0].event_id;
}

async function seedTimetable() {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;
    await client.query("SET LOCAL TIME ZONE 'Asia/Kolkata'");
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['slotsync.seed_timetable']);

    const departmentResult = await client.query(
      `INSERT INTO department_club (name, type)
       VALUES ('Computer Science & Engineering', 'DEPARTMENT')
       ON CONFLICT (name) DO NOTHING
       RETURNING dept_id`
    );
    const departmentId =
      departmentResult.rows[0]?.dept_id ??
      (await client.query(
        `SELECT dept_id
         FROM department_club
         WHERE name = 'Computer Science & Engineering' AND type = 'DEPARTMENT'`
      )).rows[0]?.dept_id;
    if (!departmentId) {
      throw new Error('Computer Science & Engineering department is missing or has an invalid type.');
    }

    const passwordHash = await bcrypt.hash(SYSTEM_PASSWORD, SALT_ROUNDS);
    const userResult = await client.query(
      `INSERT INTO app_user (name, email, password_hash, role, dept_id)
       VALUES ('Academic Timetable System', $1, $2, 'FACULTY', $3)
       ON CONFLICT (email) DO UPDATE
       SET name = EXCLUDED.name,
           password_hash = EXCLUDED.password_hash,
           role = EXCLUDED.role,
           dept_id = EXCLUDED.dept_id
       RETURNING user_id`,
      [SYSTEM_EMAIL, passwordHash, departmentId]
    );
    const userId = userResult.rows[0].user_id;

    const priorityResult = await client.query(
      `SELECT priority_id
       FROM event_priority
       WHERE priority_level = 1
       LIMIT 1`
    );
    if (priorityResult.rows.length === 0) {
      throw new Error('Priority level 1 is missing from event_priority.');
    }
    const priorityId = priorityResult.rows[0].priority_id;

    const classEventId = await getOrCreateEvent(
      client,
      priorityId,
      'Scheduled Class — Regular Timetable',
      'CLASS',
      'Recurring academic class from the December 2026–February 2027 timetable.'
    );
    const labEventId = await getOrCreateEvent(
      client,
      priorityId,
      'Scheduled Lab Session — Academic Timetable',
      'LAB_SESSION',
      'Recurring academic laboratory session from the December 2026–February 2027 timetable.'
    );

    const venueResult = await client.query(
      `SELECT venue_id, venue_type, capacity
       FROM venue
       WHERE venue_type IN ('CLASSROOM', 'LAB')
         AND availability_status = 'AVAILABLE'
       ORDER BY venue_id`
    );
    if (venueResult.rows.length === 0) {
      throw new Error('No available CLASSROOM or LAB venues were found.');
    }
    const venues = venueResult.rows;
    const venueIds = venues.map((venue) => venue.venue_id);
    const timetableEventIds = [classEventId, labEventId];

    let triggersDisabled = false;
    let insertedCount = 0;
    let skippedCount = 0;
    try {
      await client.query('SAVEPOINT timetable_bookings');
      await client.query('ALTER TABLE booking DISABLE TRIGGER USER');
      triggersDisabled = true;

      await client.query(
        `DELETE FROM booking
         WHERE user_id = $1 AND event_id = ANY($2::int[])`,
        [userId, timetableEventIds]
      );

      const existingResult = await client.query(
        `SELECT b.venue_id, b.start_ts, b.end_ts
         FROM booking b
         JOIN venue v ON v.venue_id = b.venue_id
         WHERE b.status = 'APPROVED'
           AND v.venue_type IN ('CLASSROOM', 'LAB')
           AND tstzrange(b.start_ts, b.end_ts, '[)')
               && tstzrange($1::timestamptz, $2::timestamptz, '[)')`,
        [`${START_DATE}T00:00:00${IST_OFFSET}`, `${END_DATE}T23:59:59${IST_OFFSET}`]
      );
      const intervalsByVenue = new Map(venueIds.map((venueId) => [venueId, []]));
      for (const booking of existingResult.rows) {
        const intervals = intervalsByVenue.get(booking.venue_id);
        if (intervals) {
          intervals.push({
            start: new Date(booking.start_ts).getTime(),
            end: new Date(booking.end_ts).getTime(),
          });
        }
      }

      const candidates = [];
      const dates = getDates();
      for (const day of dates) {
        const utcDate = new Date(`${day.date}T00:00:00Z`);
        for (const venue of venues) {
          const eventId = venue.venue_type === 'CLASSROOM' ? classEventId : labEventId;
          const attendees = Math.min(venue.capacity, venue.venue_type === 'CLASSROOM' ? 48 : 24);
          for (const slot of buildVenueSlots(venue, day, utcDate)) {
            const start = Date.parse(slot.start_ts);
            const end = Date.parse(slot.end_ts);
            const intervals = intervalsByVenue.get(venue.venue_id);
            if (intervals.some((interval) => start < interval.end && end > interval.start)) {
              skippedCount += 1;
              continue;
            }

            intervals.push({ start, end });
            candidates.push({
              user_id: userId,
              venue_id: venue.venue_id,
              event_id: eventId,
              start_ts: slot.start_ts,
              end_ts: slot.end_ts,
              expected_attendees: attendees,
            });
          }
        }
      }

      if (candidates.length > 0) {
        await client.query(
          `INSERT INTO booking (
             user_id, venue_id, event_id, start_ts, end_ts, expected_attendees, status
           )
           SELECT rows.user_id,
                  rows.venue_id,
                  rows.event_id,
                  rows.start_ts,
                  rows.end_ts,
                  rows.expected_attendees,
                  'APPROVED'
           FROM UNNEST(
             $1::int[],
             $2::int[],
             $3::int[],
             $4::timestamptz[],
             $5::timestamptz[],
             $6::int[]
           ) AS rows(user_id, venue_id, event_id, start_ts, end_ts, expected_attendees)`,
          [
            candidates.map((row) => row.user_id),
            candidates.map((row) => row.venue_id),
            candidates.map((row) => row.event_id),
            candidates.map((row) => row.start_ts),
            candidates.map((row) => row.end_ts),
            candidates.map((row) => row.expected_attendees),
          ]
        );
        insertedCount = candidates.length;
      }
    } catch (err) {
      await client.query('ROLLBACK TO SAVEPOINT timetable_bookings');
      throw err;
    } finally {
      if (triggersDisabled) {
        await client.query('ALTER TABLE booking ENABLE TRIGGER USER');
      }
    }

    await client.query('COMMIT');
    transactionStarted = false;
    console.log(
      `Timetable seed complete: inserted ${insertedCount} approved bookings; skipped ${skippedCount} overlapping approved bookings.`
    );
  } catch (err) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to roll back timetable seed transaction:', rollbackError);
      }
    }
    throw err;
  } finally {
    client.release();
  }
}

seedTimetable()
  .catch((err) => {
    console.error('Timetable seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
