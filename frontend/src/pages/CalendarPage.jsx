import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import '@fullcalendar/react/themes/classic/palette.css';
import { MOCK_BOOKINGS } from '../data/mockData';

export default function CalendarPage({ bookings = MOCK_BOOKINGS }) {
    const events = bookings
        .filter((b) => b.status !== 'CANCELLED' && b.status !== 'REJECTED')
        .map((b) => ({
            id: String(b.booking_id),
            title: `${b.venue_name}: ${b.event_name} (${b.status})`,
            start: b.start_ts,
            end: b.end_ts,
            backgroundColor: b.status === 'APPROVED' ? '#16a34a' : '#d97706',
            borderColor: b.status === 'APPROVED' ? '#15803d' : '#b45309',
        }));

    return (
        <div className="max-w-6xl mx-auto p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h1 className="text-2xl font-bold">Venue Availability Calendar</h1>
                <div className="flex gap-3 text-xs font-medium">
                    <span className="px-2.5 py-1 rounded bg-green-100 text-green-800">Approved</span>
                    <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-800">Pending</span>
                </div>
            </div>

            <div className="bg-white p-4 rounded shadow">
                <FullCalendar
                    plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin, interactionPlugin]}
                    initialView="timeGridWeek"
                    initialDate="2026-12-17"
                    headerToolbar={{
                        left: 'prev,next today',
                        center: 'title',
                        right: 'dayGridMonth,timeGridWeek',
                    }}
                    slotMinTime="08:00:00"
                    slotMaxTime="21:00:00"
                    events={events}
                    height="auto"
                />
            </div>
        </div>
    );
}