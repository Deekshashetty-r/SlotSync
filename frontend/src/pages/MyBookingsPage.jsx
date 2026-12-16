import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

function formatIstRange(startTs, endTs) {
  const start = new Date(startTs).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  const end = new Date(endTs).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  return `${start} – ${end}`;
}

export default function MyBookingsPage({ user, onRefresh }) {
  const [bookings, setBookings] = useState([]);
  const [alternativesMap, setAlternativesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const mineOnly = user?.role !== 'ADMIN';
      const res = await api.getBookings(mineOnly);
      const list = res.bookings || [];
      setBookings(list);

      const needingAlts = list.filter(
        (b) => b.status === 'REJECTED' || b.status === 'PREEMPTED'
      );
      if (needingAlts.length > 0) {
        const entries = await Promise.all(
          needingAlts.map(async (b) => {
            try {
              const altRes = await api.getVenueAlternatives(
                b.venue_id,
                b.start_ts,
                b.end_ts,
                b.expected_attendees
              );
              return [b.booking_id, altRes.alternatives || []];
            } catch {
              return [b.booking_id, []];
            }
          })
        );
        setAlternativesMap(Object.fromEntries(entries));
      } else {
        setAlternativesMap({});
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load bookings.' });
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setFeedback(null);
    try {
      const res = await api.cancelBooking(bookingId);
      setFeedback({ type: 'success', text: res.message || 'Booking cancelled.' });
      await loadBookings();
      onRefresh?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleOneClickRebook = async (oldBooking, altVenue) => {
    setFeedback(null);
    try {
      const res = await api.createBooking({
        venue_id: altVenue.venue_id,
        event_id: oldBooking.event_id,
        start_ts: oldBooking.start_ts,
        end_ts: oldBooking.end_ts,
        expected_attendees: oldBooking.expected_attendees,
      });
      setFeedback({
        type: 'success',
        text: res.message || `Rebooked at ${altVenue.venue_name} (PENDING).`,
      });
      await loadBookings();
      onRefresh?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-green-100 text-green-800';
      case 'PENDING':
        return 'bg-amber-100 text-amber-800';
      case 'REJECTED':
      case 'PREEMPTED':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-200 text-gray-700';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">
          {user?.role === 'ADMIN' ? 'All Bookings' : 'My Bookings'}
        </h1>
        <button
          type="button"
          onClick={loadBookings}
          className="text-xs border border-gray-300 bg-white hover:bg-gray-50 px-3 py-1.5 rounded font-medium"
        >
          Refresh
        </button>
      </div>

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

      {loading ? (
        <p className="text-gray-600 bg-white p-6 rounded shadow">Loading bookings...</p>
      ) : bookings.length === 0 ? (
        <p className="text-gray-600 bg-white p-6 rounded shadow">No bookings yet.</p>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const canCancel = b.status === 'PENDING' || b.status === 'APPROVED';
            const needsAlternative = b.status === 'REJECTED' || b.status === 'PREEMPTED';
            const alternatives = alternativesMap[b.booking_id] || [];

            return (
              <div key={b.booking_id} className="bg-white p-5 rounded shadow border border-gray-100">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold">
                      {b.event_name} — <span className="text-blue-700">{b.venue_name}</span>
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                      {formatIstRange(b.start_ts, b.end_ts)} • Priority {b.priority_level} •{' '}
                      {b.expected_attendees} attendees
                    </p>
                    {b.requester_name && user?.role === 'ADMIN' && (
                      <p className="text-xs text-gray-500 mt-1">
                        Requested by {b.requester_name} ({b.requester_dept_name})
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2.5 py-1 rounded text-xs font-semibold ${getStatusBadge(
                        b.status
                      )}`}
                    >
                      {b.status}
                    </span>

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancel(b.booking_id)}
                        className="bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded font-medium"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </div>
                </div>

                {needsAlternative && alternatives.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-amber-200 bg-amber-50 p-3 rounded">
                    <p className="text-xs font-semibold text-amber-900 mb-2">
                      This slot was {b.status.toLowerCase()}. Available alternative venues for the same time:
                    </p>
                    <div className="space-y-2">
                      {alternatives.map((alt) => (
                        <div
                          key={alt.venue_id}
                          className="flex items-center justify-between bg-white p-2 rounded border text-sm"
                        >
                          <span>
                            {alt.venue_name} (Cap: {alt.capacity}, {alt.location})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOneClickRebook(b, alt)}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                          >
                            One-Click Rebook
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
