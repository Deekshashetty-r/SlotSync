import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import '@fullcalendar/react/themes/classic/palette.css';
import { Plus, X, Clock, MapPin, Users } from 'lucide-react';
import { api } from '../services/api';

export default function CalendarPage() {
  const [bookingResult, setBookingResult] = useState({ venueId: null, bookings: [] });
  const [venues, setVenues] = useState([]);
  const [venueFilter, setVenueFilter] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [error, setError] = useState('');
  const [initialDate] = useState(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );

  useEffect(() => {
    let cancelled = false;
    api
      .getVenues()
      .then((venuesRes) => {
        if (cancelled) return;
        const loadedVenues = venuesRes.venues || [];
        setVenues(loadedVenues);
        const defaultVenue =
          loadedVenues.find((venue) => ['CLASSROOM', 'LAB'].includes(venue.venue_type)) ||
          loadedVenues[0];
        if (defaultVenue) setVenueFilter(String(defaultVenue.venue_id));
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load calendar data.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!venueFilter) {
      return undefined;
    }

    let cancelled = false;
    api
      .getBookings(false, { venue_id: Number(venueFilter) })
      .then((bookingsRes) => {
        if (!cancelled) {
          setBookingResult({
            venueId: Number(venueFilter),
            bookings: bookingsRes.bookings || [],
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load calendar bookings.');
      });

    return () => {
      cancelled = true;
    };
  }, [venueFilter]);

  const bookings =
    bookingResult.venueId === Number(venueFilter) ? bookingResult.bookings : [];
  const activeBookings = bookings.filter((b) => {
    if (b.status !== 'APPROVED' && b.status !== 'PENDING') return false;
    return true;
  });

  const events = activeBookings.map((b) => ({
    id: String(b.booking_id),
    title: `${b.venue_name}: ${b.event_name}`,
    start: b.start_ts,
    end: b.end_ts,
    backgroundColor: b.status === 'APPROVED' ? '#059669' : '#d97706',
    borderColor: b.status === 'APPROVED' ? '#10b981' : '#f59e0b',
    extendedProps: { booking: b },
  }));

  const formatDateTime = (ts) => {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
            Availability Calendar
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect scheduled campus slots and click any event for details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={venueFilter}
            onChange={(e) => {
              setVenueFilter(e.target.value);
              setSelectedBooking(null);
              setError('');
            }}
            aria-label="Filter calendar by venue"
            className="rounded-lg border border-white/[0.1] bg-[#11141d] px-3 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15"
          >
            <option value="" disabled>
              Select a venue
            </option>
            {venues.map((v) => (
              <option key={v.venue_id} value={v.venue_id}>
                {v.venue_name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Approved
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Pending
            </span>
          </div>

          <Link
            to="/book"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs shadow-indigo-500/20 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Request</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Selected Event Inspector */}
      {selectedBooking && (
        <div className="mb-4 rounded-xl bg-[#11141d] border border-white/[0.1] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span
                className={
                  selectedBooking.status === 'APPROVED'
                    ? 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                    : 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/25'
                }
              >
                {selectedBooking.status}
              </span>
              <h2 className="text-sm font-semibold text-white">
                {selectedBooking.event_name}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                {selectedBooking.venue_name}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                {formatDateTime(selectedBooking.start_ts)} – {formatDateTime(selectedBooking.end_ts)}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                {selectedBooking.expected_attendees} attendees
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedBooking(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label="Close event details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Calendar Card */}
      <div className="slotsync-calendar rounded-xl bg-[#11141d] border border-white/[0.08] p-4 sm:p-5">
        <FullCalendar
          plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin, interactionPlugin]}
          timeZone="Asia/Kolkata"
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
          eventClick={(info) => {
            setSelectedBooking(info.event.extendedProps?.booking || null);
          }}
          height="auto"
        />
      </div>
    </div>
  );
}
