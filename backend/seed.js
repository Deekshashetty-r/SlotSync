const bcrypt = require('bcrypt');
const pool = require('./db');

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = 'Password@123';

/**
 * Computes a TIMESTAMPTZ in Asia/Kolkata at N days from today at the given hour.
 */
async function futureIstTimestamp(client, daysAhead, hour) {
  const { rows } = await client.query(
    `SELECT (
       (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
        + make_interval(days => $1, hours => $2))
       AT TIME ZONE 'Asia/Kolkata'
     ) AS ts`,
    [daysAhead, hour]
  );
  return rows[0].ts;
}

async function seed() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL TIME ZONE 'Asia/Kolkata'");

    // 1. Departments, Clubs & Central Administration
    const deptDefs = [
      { name: 'Computer Science & Engineering', type: 'DEPARTMENT' },
      { name: 'Electronics & Communication', type: 'DEPARTMENT' },
      { name: 'Coding Club', type: 'CLUB' },
      { name: 'Robotics Society', type: 'CLUB' },
      { name: 'Central Administration', type: 'ADMINISTRATION' },
    ];

    const deptIds = {};
    for (const dept of deptDefs) {
      const { rows } = await client.query(
        `INSERT INTO department_club (name, type)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET type = EXCLUDED.type
         RETURNING dept_id`,
        [dept.name, dept.type]
      );
      deptIds[dept.name] = rows[0].dept_id;
    }

    // 2. Users (covering ADMIN, FACULTY, and CLUB_MEMBER) & Admin specialization
    const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

    const userDefs = [
      {
        name: 'Central Super Admin',
        email: 'admin@slotsync.edu',
        role: 'ADMIN',
        dept: 'Central Administration',
        isSuperAdmin: true,
      },
      {
        name: 'Dr. Ananya Rao (CSE HOD)',
        email: 'cse.hod@slotsync.edu',
        role: 'ADMIN',
        dept: 'Computer Science & Engineering',
        isSuperAdmin: false,
      },
      {
        name: 'Dr. Vikram Menon (ECE HOD)',
        email: 'ece.hod@slotsync.edu',
        role: 'ADMIN',
        dept: 'Electronics & Communication',
        isSuperAdmin: false,
      },
      {
        name: 'Prof. Rohan Kulkarni',
        email: 'faculty.cse@slotsync.edu',
        role: 'FACULTY',
        dept: 'Computer Science & Engineering',
        isSuperAdmin: false,
      },
      {
        name: 'Prof. Meera Iyer',
        email: 'faculty.ece@slotsync.edu',
        role: 'FACULTY',
        dept: 'Electronics & Communication',
        isSuperAdmin: false,
      },
      {
        name: 'Aarav Sharma (Coding Club)',
        email: 'coding.club@slotsync.edu',
        role: 'CLUB_MEMBER',
        dept: 'Coding Club',
        isSuperAdmin: false,
      },
      {
        name: 'Diya Nair (Robotics Society)',
        email: 'robotics.club@slotsync.edu',
        role: 'CLUB_MEMBER',
        dept: 'Robotics Society',
        isSuperAdmin: false,
      },
    ];

    const userIds = {};
    for (const user of userDefs) {
      const { rows } = await client.query(
        `INSERT INTO app_user (name, email, password_hash, role, dept_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             role = EXCLUDED.role,
             dept_id = EXCLUDED.dept_id
         RETURNING user_id`,
        [user.name, user.email, passwordHash, user.role, deptIds[user.dept]]
      );
      const userId = rows[0].user_id;
      userIds[user.email] = userId;

      if (user.role === 'ADMIN') {
        await client.query(
          `INSERT INTO admin (user_id, is_super_admin)
           VALUES ($1, $2)
           ON CONFLICT (user_id) DO UPDATE
           SET is_super_admin = EXCLUDED.is_super_admin`,
          [userId, user.isSuperAdmin]
        );
      }
    }

    // 3. Venues (resources)
    const venueDefs = [
      {
        venue_name: 'Main Auditorium',
        venue_type: 'AUDITORIUM',
        capacity: 500,
        location: 'Academic Block A, Ground Floor',
        availability_status: 'AVAILABLE',
        managed_by: 'Central Administration',
      },
      {
        venue_name: 'Central Seminar Hall',
        venue_type: 'SEMINAR_HALL',
        capacity: 150,
        location: 'Academic Block B, 2nd Floor',
        availability_status: 'AVAILABLE',
        managed_by: 'Central Administration',
      },
      {
        venue_name: 'CSE Innovation Lab',
        venue_type: 'LAB',
        capacity: 60,
        location: 'CSE Wing, 3rd Floor',
        availability_status: 'AVAILABLE',
        managed_by: 'Computer Science & Engineering',
      },
      {
        venue_name: 'LH-101 Smart Classroom',
        venue_type: 'CLASSROOM',
        capacity: 80,
        location: 'Academic Block A, 1st Floor',
        availability_status: 'AVAILABLE',
        managed_by: 'Computer Science & Engineering',
      },
      {
        venue_name: 'ECE Embedded Systems Lab',
        venue_type: 'LAB',
        capacity: 45,
        location: 'ECE Wing, 2nd Floor',
        availability_status: 'UNDER_MAINTENANCE',
        managed_by: 'Electronics & Communication',
      },
    ];

    const venueIds = {};
    for (const v of venueDefs) {
      const { rows } = await client.query(
        `INSERT INTO venue (
           venue_name, venue_type, capacity, location, availability_status, managed_by_dept_id
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (venue_name) DO UPDATE
         SET venue_type = EXCLUDED.venue_type,
             capacity = EXCLUDED.capacity,
             location = EXCLUDED.location,
             availability_status = EXCLUDED.availability_status,
             managed_by_dept_id = EXCLUDED.managed_by_dept_id
         RETURNING venue_id`,
        [
          v.venue_name,
          v.venue_type,
          v.capacity,
          v.location,
          v.availability_status,
          deptIds[v.managed_by],
        ]
      );
      venueIds[v.venue_name] = rows[0].venue_id;
    }

    // 4. Event priorities (1 = highest, 4 = lowest)
    const priorityDefs = [
      { level: 1, name: 'Exam / Academic' },
      { level: 2, name: 'Departmental / Official' },
      { level: 3, name: 'Major Club Event' },
      { level: 4, name: 'Routine Club Activity' },
    ];

    const priorityIds = {};
    for (const p of priorityDefs) {
      const { rows } = await client.query(
        `INSERT INTO event_priority (priority_name, priority_level)
         VALUES ($1, $2)
         ON CONFLICT (priority_level) DO UPDATE
         SET priority_name = EXCLUDED.priority_name
         RETURNING priority_id`,
        [p.name, p.level]
      );
      priorityIds[p.level] = rows[0].priority_id;
    }

    // 5. Events (no unique constraint on event_name, so lookup first for idempotency)
    const eventDefs = [
      {
        event_name: 'Mid-Semester Algorithms Exam',
        event_type: 'EXAM',
        description: 'Departmental mid-semester examination for CS301.',
        priority_level: 1,
      },
      {
        event_name: 'Departmental AI Symposium',
        event_type: 'SEMINAR',
        description: 'Official faculty and industry keynote series on applied AI.',
        priority_level: 2,
      },
      {
        event_name: 'Annual Hackathon Kickoff',
        event_type: 'COMPETITION',
        description: '24-hour inter-collegiate coding hackathon opening ceremony.',
        priority_level: 3,
      },
      {
        event_name: 'Robotics Autonomous Bot Demo',
        event_type: 'WORKSHOP',
        description: 'Live demonstration of line-following and SLAM bots.',
        priority_level: 3,
      },
      {
        event_name: 'Weekly Competitive Programming Meetup',
        event_type: 'WORKSHOP',
        description: 'Routine weekly problem-solving session for club members.',
        priority_level: 4,
      },
    ];

    const eventIds = {};
    for (const ev of eventDefs) {
      const priorityId = priorityIds[ev.priority_level];
      const existing = await client.query(
        `SELECT event_id FROM event WHERE event_name = $1 AND priority_id = $2 LIMIT 1`,
        [ev.event_name, priorityId]
      );

      if (existing.rows.length > 0) {
        eventIds[ev.event_name] = existing.rows[0].event_id;
      } else {
        const { rows } = await client.query(
          `INSERT INTO event (event_name, event_type, description, priority_id)
           VALUES ($1, $2, $3, $4)
           RETURNING event_id`,
          [ev.event_name, ev.event_type, ev.description, priorityId]
        );
        eventIds[ev.event_name] = rows[0].event_id;
      }
    }

    // 6. Sample bookings & slots via stored functions (populates approval, audit_log, notification)
    const bookingDefs = [
      {
        userEmail: 'faculty.cse@slotsync.edu',
        venueName: 'LH-101 Smart Classroom',
        eventName: 'Mid-Semester Algorithms Exam',
        daysAhead: 3,
        startHour: 9,
        endHour: 12,
        attendees: 70,
        action: 'APPROVE',
        adminEmail: 'cse.hod@slotsync.edu',
        remarks: 'Exam slot approved by CSE HOD.',
      },
      {
        userEmail: 'coding.club@slotsync.edu',
        venueName: 'Main Auditorium',
        eventName: 'Weekly Competitive Programming Meetup',
        daysAhead: 5,
        startHour: 14,
        endHour: 16,
        attendees: 120,
        action: 'APPROVE',
        adminEmail: 'admin@slotsync.edu',
        remarks: 'Approved subject to priority preemption policy.',
      },
      {
        // Overlapping higher-priority request (>48h out) -> PENDING preemption candidate
        userEmail: 'faculty.cse@slotsync.edu',
        venueName: 'Main Auditorium',
        eventName: 'Departmental AI Symposium',
        daysAhead: 5,
        startHour: 15,
        endHour: 17,
        attendees: 140,
        action: 'NONE',
      },
      {
        userEmail: 'coding.club@slotsync.edu',
        venueName: 'Central Seminar Hall',
        eventName: 'Annual Hackathon Kickoff',
        daysAhead: 6,
        startHour: 10,
        endHour: 13,
        attendees: 100,
        action: 'NONE',
      },
      {
        userEmail: 'robotics.club@slotsync.edu',
        venueName: 'CSE Innovation Lab',
        eventName: 'Robotics Autonomous Bot Demo',
        daysAhead: 4,
        startHour: 15,
        endHour: 17,
        attendees: 40,
        action: 'REJECT',
        adminEmail: 'cse.hod@slotsync.edu',
        remarks: 'CSE Innovation Lab reserved for department lab evaluations.',
      },
      {
        userEmail: 'coding.club@slotsync.edu',
        venueName: 'Central Seminar Hall',
        eventName: 'Weekly Competitive Programming Meetup',
        daysAhead: 7,
        startHour: 16,
        endHour: 18,
        attendees: 50,
        action: 'CANCEL',
      },
    ];

    let createdBookings = 0;
    let skippedBookings = 0;

    for (const b of bookingDefs) {
      const userId = userIds[b.userEmail];
      const venueId = venueIds[b.venueName];
      const eventId = eventIds[b.eventName];

      const existing = await client.query(
        `SELECT booking_id FROM booking
         WHERE user_id = $1 AND venue_id = $2 AND event_id = $3
         LIMIT 1`,
        [userId, venueId, eventId]
      );

      if (existing.rows.length > 0) {
        skippedBookings += 1;
        continue;
      }

      const startTs = await futureIstTimestamp(client, b.daysAhead, b.startHour);
      const endTs = await futureIstTimestamp(client, b.daysAhead, b.endHour);

      const reqRes = await client.query(
        `SELECT request_booking($1, $2, $3, $4, $5, $6) AS result`,
        [userId, venueId, eventId, startTs, endTs, b.attendees]
      );
      const reqPayload = reqRes.rows[0].result;
      if (!reqPayload.success) {
        throw new Error(`request_booking failed (${b.eventName}): ${reqPayload.message}`);
      }

      const bookingId = reqPayload.booking_id;

      if (b.action === 'APPROVE') {
        const appRes = await client.query(
          `SELECT approve_booking($1, $2, $3, $4) AS result`,
          [bookingId, userIds[b.adminEmail], b.remarks, false]
        );
        if (!appRes.rows[0].result.success) {
          throw new Error(`approve_booking failed (#${bookingId}): ${appRes.rows[0].result.message}`);
        }
      } else if (b.action === 'REJECT') {
        const rejRes = await client.query(
          `SELECT reject_booking($1, $2, $3) AS result`,
          [bookingId, userIds[b.adminEmail], b.remarks]
        );
        if (!rejRes.rows[0].result.success) {
          throw new Error(`reject_booking failed (#${bookingId}): ${rejRes.rows[0].result.message}`);
        }
      } else if (b.action === 'CANCEL') {
        const canRes = await client.query(
          `SELECT cancel_booking($1, $2) AS result`,
          [bookingId, userId]
        );
        if (!canRes.rows[0].result.success) {
          throw new Error(`cancel_booking failed (#${bookingId}): ${canRes.rows[0].result.message}`);
        }
      }

      createdBookings += 1;
    }

    await client.query('COMMIT');

    console.log(
      `Seed completed successfully. Departments: ${deptDefs.length}, Users: ${userDefs.length}, Venues: ${venueDefs.length}, Priorities: ${priorityDefs.length}, Events: ${eventDefs.length}, Bookings created: ${createdBookings}, skipped (already present): ${skippedBookings}.`
    );
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed, transaction rolled back:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
