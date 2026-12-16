import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { MOCK_BOOKINGS } from '../data/mockData';

export default function CalendarPage() {
    const events = MOCK_BOOKINGS.map((b) => ({
        id: String(b.booking_id),
        title: `${b.venue_name}: ${b.event_name} (${b.status})`,
        start: b.start_ts,
        end: b.end_ts,
    }));

    return (
        <div className="max-w-6xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-4">Venue Availability Calendar</h1>
            <div className="bg-white p-4 rounded shadow">
                <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                    initialView="timeGridWeek"
                    events={events}
                    height="auto"
                />
            </div>
        </div>
    );
}