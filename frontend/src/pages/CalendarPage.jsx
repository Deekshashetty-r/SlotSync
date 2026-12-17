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
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Venue Availability Calendar</h1>
                    <p className="text-slate-600 text-sm mt-1">View scheduled slots and check open times across campus venues.</p>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Approved
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Pending
                    </span>
                </div>
            </div>

            <div className="rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm p-5 sm:p-6">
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