import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Users,
  CalendarClock,
  ArrowRight,
  Wrench,
} from 'lucide-react';
import { api } from '../services/api';

function getDefaultDateIst() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function BookingFormPage({ onBookingCreated }) {
  const [searchParams] = useSearchParams();
  const initialVenueParam = searchParams.get('venueId');
  const initialDateParam = searchParams.get('date');
  const initialStartParam = searchParams.get('startTime');
  const initialEndParam = searchParams.get('endTime');

  const validInitialDate =
    initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)
      ? initialDateParam
      : getDefaultDateIst();
  const validInitialStart =
    initialStartParam && /^\d{2}:\d{2}$/.test(initialStartParam)
      ? initialStartParam
      : '10:00';
  const validInitialEnd =
    initialEndParam && /^\d{2}:\d{2}$/.test(initialEndParam)
      ? initialEndParam
      : '12:00';

  const [venues, setVenues] = useState([]);
  const [venueBookingsResult, setVenueBookingsResult] = useState({
    venueId: '',
    bookings: [],
  });
  const [bookingRefresh, setBookingRefresh] = useState(0);
  const [priorities, setPriorities] = useState([]);
  const [venueId, setVenueId] = useState('');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('WORKSHOP');
  const [priorityId, setPriorityId] = useState('');
  const [bookingDate, setBookingDate] = useState(validInitialDate);
  const [startTime, setStartTime] = useState(validInitialStart);
  const [endTime, setEndTime] = useState(validInitialEnd);
  const [attendees, setAttendees] = useState(50);
  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [alternatives, setAlternatives] = useState([]);

  useEffect(() => {
    let cancelled = false;
    async function loadOptions() {
      try {
        const [venuesRes, prioritiesRes] = await Promise.all([
          api.getVenues(),
          api.getPriorities(),
        ]);
        if (cancelled) return;
        const loadedVenues = venuesRes.venues || [];
        const loadedPriorities = prioritiesRes.priorities || [];
        setVenues(loadedVenues);
        setPriorities(loadedPriorities);

        const paramId = Number(initialVenueParam);
        const matchingVenue = loadedVenues.find((v) => v.venue_id === paramId);
        if (matchingVenue) {
          setVenueId(String(matchingVenue.venue_id));
        } else if (loadedVenues.length > 0) {
          setVenueId(String(loadedVenues[0].venue_id));
        }

        const defaultPriority =
          loadedPriorities.find((p) => p.priority_level === 3) || loadedPriorities[0];
        if (defaultPriority) {
          setPriorityId(String(defaultPriority.priority_id));
        }
      } catch (err) {
        if (!cancelled) {
          setFeedback({ type: 'error', text: err.message || 'Failed to load form options.' });
        }
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    }
    loadOptions();
    return () => {
      cancelled = true;
    };
  }, [initialVenueParam]);

  const selectedVenue = venues.find((v) => v.venue_id === Number(venueId));

  useEffect(() => {
    if (!venueId) {
      return undefined;
    }

    let cancelled = false;
    api
      .getBookings(false, { venue_id: Number(venueId) })
      .then((res) => {
        if (cancelled) return;
        setVenueBookingsResult({
          venueId,
          bookings: (res.bookings || []).filter(
            (booking) =>
              booking.status !== 'CANCELLED' &&
              booking.status !== 'REJECTED' &&
              booking.status !== 'PREEMPTED'
          ),
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({ type: 'error', text: err.message || 'Failed to load venue schedule.' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [venueId, bookingRefresh]);

  const venueBookings =
    venueBookingsResult.venueId === venueId ? venueBookingsResult.bookings : [];
  const capacityRatio = selectedVenue
    ? Math.min(100, Math.round((Number(attendees || 0) / selectedVenue.capacity) * 100))
    : 0;
  const isOverCapacity = selectedVenue && Number(attendees) > selectedVenue.capacity;
  const isMaintenance = selectedVenue && selectedVenue.availability_status !== 'AVAILABLE';

  const buildTimestamps = () => {
    if (!bookingDate || !startTime || !endTime) {
      return { error: 'Please select a date, start time, and end time.' };
    }
    const startTs = `${bookingDate}T${startTime}:00+05:30`;
    const endTs = `${bookingDate}T${endTime}:00+05:30`;
    if (Date.parse(endTs) <= Date.parse(startTs)) {
      return { error: 'End time must be after start time.' };
    }
    return { startTs, endTs };
  };

  const submitBooking = async (targetVenueId = Number(venueId)) => {
    setFeedback(null);
    setAlternatives([]);

    if (!targetVenueId) {
      setFeedback({ type: 'error', text: 'Please select a venue.' });
      return;
    }

    const ts = buildTimestamps();
    if (ts.error) {
      setFeedback({ type: 'error', text: ts.error });
      return;
    }

    const targetVenue = venues.find((v) => v.venue_id === Number(targetVenueId));
    if (targetVenue && targetVenue.availability_status !== 'AVAILABLE') {
      setFeedback({
        type: 'error',
        text: `${targetVenue.venue_name} is currently under maintenance and cannot be booked.`,
      });
      return;
    }
    if (targetVenue && Number(attendees) > targetVenue.capacity) {
      setFeedback({
        type: 'error',
        text: `Capacity exceeded. ${targetVenue.venue_name} holds up to ${targetVenue.capacity} seats.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        venue_id: Number(targetVenueId),
        event_name: eventName.trim(),
        event_type: eventType.trim(),
        priority_id: Number(priorityId),
        start_ts: ts.startTs,
        end_ts: ts.endTs,
        expected_attendees: Number(attendees),
      };
      const res = await api.createBooking(payload);
      setFeedback({
        type: 'success',
        text: res.message || `Booking #${res.booking_id} submitted (${res.status}).`,
      });
      setEventName('');
      setBookingRefresh((refresh) => refresh + 1);
      onBookingCreated?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      try {
        const altRes = await api.getVenueAlternatives(
          targetVenueId,
          ts.startTs,
          ts.endTs,
          Number(attendees)
        );
        setAlternatives(altRes.alternatives || []);
      } catch {
        // Ignore alternative lookup failure
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitBooking();
  };

  const formatSlot = (ts) => {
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

  if (loadingInit) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 text-sm text-slate-400">
        Loading booking form...
      </div>
    );
  }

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
          {feedback && (
            <div
              className={`mb-5 p-4 rounded-xl border text-sm ${
                feedback.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/25 text-rose-200'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-semibold">{feedback.text}</p>
                  {feedback.type === 'success' && (
                    <Link
                      to="/my-bookings"
                      className="inline-flex items-center gap-1 mt-1.5 text-xs font-medium text-emerald-300 hover:text-emerald-200 underline"
                    >
                      <span>View in My Bookings</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}

          {alternatives.length > 0 && (
            <div className="mb-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-sm">
              <p className="font-semibold text-xs text-amber-300 uppercase tracking-wider mb-2.5">
                Suggested Alternative Venues
              </p>
              <div className="space-y-2">
                {alternatives.map((alt) => (
                  <div
                    key={alt.venue_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0b0d13] border border-white/[0.08] px-3 py-2 text-xs"
                  >
                    <span className="text-slate-200">
                      <strong className="font-semibold text-white">{alt.venue_name}</strong> • Cap:{' '}
                      {alt.capacity} ({alt.location})
                    </span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setVenueId(String(alt.venue_id));
                        submitBooking(alt.venue_id);
                      }}
                      className="px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      One-Click Rebook
                    </button>
                  </div>
                ))}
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
                  setFeedback(null);
                  setAlternatives([]);
                }}
                required
                className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
              >
                {venues.map((v) => (
                  <option key={v.venue_id} value={v.venue_id}>
                    {v.venue_name} — {v.capacity} seats ({v.location})
                    {v.availability_status !== 'AVAILABLE' ? ' [Maintenance]' : ''}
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
                  placeholder="WORKSHOP, SEMINAR, EXAM..."
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Priority Level
                </label>
                <select
                  value={priorityId}
                  onChange={(e) => setPriorityId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                >
                  {priorities.map((p) => (
                    <option key={p.priority_id} value={p.priority_id}>
                      P{p.priority_level} — {p.priority_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Date (IST)
                </label>
                <input
                  type="date"
                  required
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Start Time
                </label>
                <input
                  type="time"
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
                  type="time"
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
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
              >
                <span>{submitting ? 'Submitting...' : 'Submit Booking Request'}</span>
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
