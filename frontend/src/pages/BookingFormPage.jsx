import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, MapPin, Users, CalendarClock, ArrowRight, Wrench } from 'lucide-react';
import { MOCK_VENUES } from '../data/mockData';

export default function BookingFormPage({ bookings = [], onAddBooking }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialVenueParam = Number(searchParams.get('venueId'));
  const validInitialVenue = MOCK_VENUES.some((v) => v.venue_id === initialVenueParam)
    ? initialVenueParam
    : MOCK_VENUES[0].venue_id;

  const [venueId, setVenueId] = useState(validInitialVenue);
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('WORKSHOP');
  const [priority, setPriority] = useState(3);
  const [startTime, setStartTime] = useState('2026-12-17T10:00');
  const [endTime, setEndTime] = useState('2026-12-17T12:00');
  const [attendees, setAttendees] = useState(50);
  const [error, setError] = useState('');
  const [suggestedVenue, setSuggestedVenue] = useState(null);

  const selectedVenue = MOCK_VENUES.find((v) => v.venue_id === Number(venueId));

  const venueBookings = bookings.filter(
    (b) =>
      b.venue_id === Number(venueId) &&
      b.status !== 'CANCELLED' &&
      b.status !== 'REJECTED'
  );

  const capacityRatio = selectedVenue
    ? Math.min(100, Math.round((Number(attendees || 0) / selectedVenue.capacity) * 100))
    : 0;
  const isOverCapacity = selectedVenue && Number(attendees) > selectedVenue.capacity;
  const isMaintenance = selectedVenue?.availability_status !== 'AVAILABLE';

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuggestedVenue(null);

    if (isMaintenance) {
      setError(`${selectedVenue.venue_name} is currently under maintenance and cannot be booked.`);
      return;
    }

    if (isOverCapacity) {
      setError(
        `Capacity exceeded. ${selectedVenue.venue_name} holds up to ${selectedVenue.capacity} seats.`
      );
      return;
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    if (end <= start) {
      setError('End time must be after start time.');
      return;
    }

    const hasClash = bookings.some((b) => {
      if (b.status === 'CANCELLED' || b.status === 'REJECTED') return false;
      if (b.venue_id !== Number(venueId)) return false;
      const bStart = new Date(b.start_ts);
      const bEnd = new Date(b.end_ts);
      return start < bEnd && end > bStart;
    });

    if (hasClash) {
      const alt = MOCK_VENUES.find((v) => {
        if (v.venue_id === Number(venueId)) return false;
        if (v.availability_status !== 'AVAILABLE') return false;
        if (v.capacity < Number(attendees)) return false;
        return !bookings.some((b) => {
          if (b.status === 'CANCELLED' || b.status === 'REJECTED') return false;
          if (b.venue_id !== v.venue_id) return false;
          return start < new Date(b.end_ts) && end > new Date(b.start_ts);
        });
      });

      setError(`Time slot conflict detected for ${selectedVenue.venue_name}.`);
      if (alt) setSuggestedVenue(alt);
      return;
    }

    if (onAddBooking) {
      onAddBooking({
        booking_id: Date.now(),
        venue_id: Number(venueId),
        venue_name: selectedVenue.venue_name,
        event_name: eventName,
        event_type: eventType,
        priority: Number(priority),
        priority_level: Number(priority),
        start_ts: startTime,
        end_ts: endTime,
        expected_attendees: Number(attendees),
        status: 'PENDING',
        remarks: 'Waiting for admin approval',
        admin_remarks: 'Waiting for admin approval',
      });
    }

    navigate('/my-bookings');
  };

  const formatSlot = (ts) => {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
          Request a Venue Booking
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Submit your event schedule for clash detection and admin approval.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Card */}
        <div className="lg:col-span-7 rounded-xl bg-[#11141d] border border-white/[0.08] p-6 sm:p-7">
          {error && (
            <div className="mb-5 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-sm">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-rose-300">{error}</p>
                  {suggestedVenue && (
                    <div className="mt-2.5 pt-2.5 border-t border-rose-500/20 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-rose-200/90">
                        Available alternative:{' '}
                        <strong className="font-semibold text-white">
                          {suggestedVenue.venue_name}
                        </strong>{' '}
                        ({suggestedVenue.capacity} seats)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setVenueId(suggestedVenue.venue_id);
                          setError('');
                          setSuggestedVenue(null);
                        }}
                        className="px-3 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Switch Venue
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Select Venue
              </label>
              <select
                value={venueId}
                onChange={(e) => {
                  setVenueId(e.target.value);
                  setError('');
                  setSuggestedVenue(null);
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
              >
                {MOCK_VENUES.map((v) => (
                  <option key={v.venue_id} value={v.venue_id}>
                    {v.venue_name} — {v.capacity} seats
                    {v.availability_status !== 'AVAILABLE' ? ' (Maintenance)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Event Name
              </label>
              <input
                type="text"
                required
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="e.g., Applied AI Workshop"
                className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Event Type
                </label>
                <input
                  type="text"
                  required
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                >
                  <option value="1">P1 — Critical Academic / Exam</option>
                  <option value="2">P2 — Department Event</option>
                  <option value="3">P3 — Major Club Event</option>
                  <option value="4">P4 — Casual Meetup</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Start Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  End Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Expected Attendees
              </label>
              <input
                type="number"
                min="1"
                required
                value={attendees}
                onChange={(e) => setAttendees(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold rounded-xl shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
              >
                <span>Submit Booking Request</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>

        {/* Venue Summary Sidebar */}
        {selectedVenue && (
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-5">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Selected Venue
                  </span>
                  <h2 className="text-base font-semibold text-white mt-0.5">
                    {selectedVenue.venue_name}
                  </h2>
                </div>
                <span
                  className={
                    isMaintenance
                      ? 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25'
                      : 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                  }
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isMaintenance ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                  />
                  {isMaintenance ? 'Maintenance' : 'Available'}
                </span>
              </div>

              <div className="space-y-2 text-xs text-slate-400 mb-4">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" />
                  <span>{selectedVenue.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span className="tabular-nums">Max capacity: {selectedVenue.capacity} seats</span>
                </div>
              </div>

              {isMaintenance && (
                <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
                  <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                  <span>This venue is marked under maintenance. Choose another space to submit.</span>
                </div>
              )}

              {/* Capacity Utilization Bar */}
              <div className="pt-3 border-t border-white/[0.06]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-400 font-medium">Capacity Utilization</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      isOverCapacity ? 'text-rose-400' : 'text-slate-200'
                    }`}
                  >
                    {Number(attendees || 0)} / {selectedVenue.capacity} ({capacityRatio}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOverCapacity ? 'bg-rose-500' : 'bg-indigo-500'
                    }`}
                    style={{ width: `${capacityRatio}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Existing Slots for Selected Venue */}
            <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-5">
              <div className="flex items-center gap-2 mb-3">
                <CalendarClock className="w-4 h-4 text-slate-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Existing Schedule
                </h3>
              </div>

              {venueBookings.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No active reservations on this venue yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {venueBookings.map((b) => (
                    <li
                      key={b.booking_id}
                      className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.07] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100 truncate">
                          {b.event_name}
                        </span>
                        <span
                          className={
                            b.status === 'APPROVED'
                              ? 'text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded'
                              : 'text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 rounded'
                          }
                        >
                          {b.status}
                        </span>
                      </div>
                      <p className="text-slate-400 mt-1 tabular-nums">
                        {formatSlot(b.start_ts)} – {formatSlot(b.end_ts)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
