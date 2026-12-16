export const PRIORITY_LEVELS = [
    { level: 1, label: '1 - Exam / Academic Mandatory' },
    { level: 2, label: '2 - Departmental / Official' },
    { level: 3, label: '3 - Major Club Event' },
    { level: 4, label: '4 - Routine Club Activity' },
];

export const MOCK_VENUES = [
    {
        venue_id: 1,
        venue_name: 'Main Auditorium',
        venue_type: 'AUDITORIUM',
        capacity: 350,
        location: 'Central Block',
        availability_status: 'AVAILABLE',
    },
    {
        venue_id: 2,
        venue_name: 'Seminar Hall B',
        venue_type: 'SEMINAR_HALL',
        capacity: 120,
        location: 'CSBS Block',
        availability_status: 'AVAILABLE',
    },
    {
        venue_id: 3,
        venue_name: 'Room 302',
        venue_type: 'CLASSROOM',
        capacity: 60,
        location: 'Academic Block 2',
        availability_status: 'UNDER_MAINTENANCE',
    },
];

export const MOCK_BOOKINGS = [
    {
        booking_id: 101,
        venue_id: 1,
        venue_name: 'Main Auditorium',
        event_name: 'Semester Mid-Term Briefing',
        priority_level: 1,
        start_ts: '2026-12-17T10:00:00',
        end_ts: '2026-12-17T12:00:00',
        expected_attendees: 250,
        status: 'APPROVED',
        remarks: 'Approved by Admin',
    },
    {
        booking_id: 102,
        venue_id: 2,
        venue_name: 'Seminar Hall B',
        event_name: 'Coding Club Meetup',
        priority_level: 4,
        start_ts: '2026-12-17T14:00:00',
        end_ts: '2026-12-17T16:00:00',
        expected_attendees: 80,
        status: 'PENDING',
        remarks: 'Waiting for admin approval',
    },
];

export const MOCK_NOTIFICATIONS = [
    {
        notification_id: 1,
        message: 'Your booking "Coding Club Meetup" is currently PENDING review.',
        is_read: false,
        created_at: '2026-12-16 11:30',
    },
];