import { useEffect, useState } from 'react';
import { api } from '../services/api';

function getDefaultDateIst() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function BookingFormPage({ onBookingCreated }) {
  const [venues, setVenues] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [venueId, setVenueId] = useState('');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('WORKSHOP');
  const [priorityId, setPriorityId] = useState('');
  const [bookingDate, setBookingDate] = useState(getDefaultDateIst);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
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
        if (loadedVenues.length > 0) {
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
  }, []);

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

    const selectedVenue = venues.find((v) => v.venue_id === Number(targetVenueId));
    if (selectedVenue && selectedVenue.availability_status !== 'AVAILABLE') {
      setFeedback({ type: 'error', text: 'Selected venue is currently UNDER_MAINTENANCE.' });
      return;
    }
    if (selectedVenue && Number(attendees) > selectedVenue.capacity) {
      setFeedback({
        type: 'error',
        text: `Expected attendees (${attendees}) exceed venue capacity (${selectedVenue.capacity}).`,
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

  if (loadingInit) {
    return <div className="max-w-2xl mx-auto p-6 text-gray-600">Loading booking form...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Request a Venue Booking</h1>

      {feedback && (
        <div
          className={`p-3 rounded mb-4 text-sm ${
            feedback.type === 'error'
              ? 'bg-red-100 text-red-800'
              : 'bg-green-100 text-green-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {alternatives.length > 0 && (
        <div className="mb-4 p-4 border border-amber-300 bg-amber-50 rounded">
          <p className="font-semibold text-sm mb-2">Suggested Alternative Venues:</p>
          <div className="space-y-2">
            {alternatives.map((alt) => (
              <div
                key={alt.venue_id}
                className="flex items-center justify-between bg-white p-2 rounded border"
              >
                <span className="text-sm">
                  {alt.venue_name} (Cap: {alt.capacity}, {alt.location})
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setVenueId(String(alt.venue_id));
                    submitBooking(alt.venue_id);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded disabled:opacity-50"
                >
                  One-Click Rebook
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 bg-white p-6 rounded shadow">
        <div>
          <label className="block text-sm font-medium mb-1">Venue</label>
          <select
            value={venueId}
            onChange={(e) => setVenueId(e.target.value)}
            required
            className="w-full border rounded px-3 py-2 bg-white"
          >
            {venues.map((v) => (
              <option key={v.venue_id} value={v.venue_id}>
                {v.venue_name} (Cap: {v.capacity} • {v.location})
                {v.availability_status === 'UNDER_MAINTENANCE' ? ' [MAINTENANCE]' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Event Name</label>
          <input
            type="text"
            required
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            className="w-full border rounded px-3 py-2"
            placeholder="e.g., AI Workshop"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Event Type</label>
            <input
              type="text"
              required
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full border rounded px-3 py-2"
              placeholder="WORKSHOP, SEMINAR, EXAM..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Priority Level</label>
            <select
              value={priorityId}
              onChange={(e) => setPriorityId(e.target.value)}
              required
              className="w-full border rounded px-3 py-2 bg-white"
            >
              {priorities.map((p) => (
                <option key={p.priority_id} value={p.priority_id}>
                  {p.priority_level} - {p.priority_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Date</label>
            <input
              type="date"
              required
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Start Time</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">End Time</label>
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Expected Attendees</label>
          <input
            type="number"
            min="1"
            required
            value={attendees}
            onChange={(e) => setAttendees(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded font-medium disabled:opacity-50"
        >
          {submitting ? 'Submitting...' : 'Submit Booking Request'}
        </button>
      </form>
    </div>
  );
}
