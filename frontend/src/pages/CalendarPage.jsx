import { useEffect, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import '@fullcalendar/react/themes/classic/palette.css';
import { api } from '../services/api';

export default function CalendarPage({ bookings: initialBookings = [] }) {
  const [bookings, setBookings] = useState(initialBookings);
  const [error, setError] = useState('');

  useEffect(() => {
    setBookings(initialBookings);
  }, [initialBookings]);

  useEffect(() => {
    let cancelled = false;
    api
      .getBookings(false)
      .then((res) => {
        if (!cancelled) setBookings(res.bookings || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load calendar bookings.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const events = bookings
    .filter((b) => b.status === 'APPROVED' || b.status === 'PENDING')
    .map((b) => ({
      id: String(b.booking_id),
      title: `${b.venue_name}: ${b.event_name} (${b.status})`,
      start: b.start_ts,
      end: b.end_ts,
      backgroundColor: b.status === 'APPROVED' ? '#16a34a' : '#d97706',
      borderColor: b.status === 'APPROVED' ? '#15803d' : '#b45309',
    }));

  const initialDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h1 className="text-2xl font-bold">Venue Availability Calendar</h1>
        <div className="flex gap-3 text-xs font-medium">
          <span className="px-2.5 py-1 rounded bg-green-100 text-green-800">Approved</span>
          <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-800">Pending</span>
        </div>
      </div>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      <div className="bg-white p-4 rounded shadow">
        <FullCalendar
          plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="timeGridWeek"
          initialDate={initialDate}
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
