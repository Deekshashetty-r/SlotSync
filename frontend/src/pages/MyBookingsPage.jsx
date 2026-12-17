import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Users,
  MapPin,
  Plus,
  ListChecks,
  RotateCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../services/api';

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'CLOSED', label: 'Cancelled / Rejected / Preempted' },
];

export default function MyBookingsPage({ user, onRefresh }) {
  const [bookings, setBookings] = useState([]);
  const [alternativesMap, setAlternativesMap] = useState({});
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const userRole = user?.role;

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const mineOnly = userRole !== 'ADMIN';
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
  }, [userRole]);

  useEffect(() => {
    let cancelled = false;
    const mineOnly = userRole !== 'ADMIN';
    api
      .getBookings(mineOnly)
      .then(async (res) => {
        if (cancelled) return;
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
          if (!cancelled) setAlternativesMap(Object.fromEntries(entries));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({ type: 'error', text: err.message || 'Failed to load bookings.' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userRole]);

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

  const getBadgeStyle = (status) => {
    if (status === 'APPROVED') {
      return {
        pill: 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
        dot: 'w-1.5 h-1.5 rounded-full bg-emerald-400',
      };
    }
    if (status === 'PENDING') {
      return {
        pill: 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/25',
        dot: 'w-1.5 h-1.5 rounded-full bg-amber-400',
      };
    }
    if (status === 'REJECTED' || status === 'PREEMPTED') {
      return {
        pill: 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25',
        dot: 'w-1.5 h-1.5 rounded-full bg-rose-400',
      };
    }
    return {
      pill: 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/[0.05] text-slate-400 border border-white/[0.1]',
      dot: 'w-1.5 h-1.5 rounded-full bg-slate-500',
    };
  };

  const formatTimeRange = (startTs, endTs) => {
    const start = new Date(startTs);
    const end = new Date(endTs);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return `${startTs} – ${endTs}`;
    }
    const datePart = start.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
    const startTimeStr = start.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
    const endTimeStr = end.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
    return `${datePart} • ${startTimeStr} – ${endTimeStr}`;
  };

  const isClosed = (status) =>
    status === 'CANCELLED' || status === 'REJECTED' || status === 'PREEMPTED';

  const counts = {
    ALL: bookings.length,
    APPROVED: bookings.filter((b) => b.status === 'APPROVED').length,
    PENDING: bookings.filter((b) => b.status === 'PENDING').length,
    CLOSED: bookings.filter((b) => isClosed(b.status)).length,
  };

  const filtered = bookings.filter((b) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'CLOSED') return isClosed(b.status);
    return b.status === statusFilter;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
            {user?.role === 'ADMIN' ? 'All Bookings' : 'My Bookings'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track approval status, schedule details, and alternative venue suggestions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadBookings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-white/[0.08] bg-[#11141d] text-slate-300 hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <Link
            to="/book"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs shadow-indigo-500/20 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Request</span>
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-sm flex items-start gap-2.5 ${
            feedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/25 text-rose-300'
              : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-5 border-b border-white/[0.08] pb-3">
        {STATUS_TABS.map((tab) => {
          const isActive = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-white/[0.1] text-white border border-white/[0.12]'
                  : 'bg-transparent text-slate-400 border border-transparent hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[11px] tabular-nums ${
                  isActive ? 'bg-white/[0.12] text-white' : 'bg-white/[0.05] text-slate-500'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bookings List */}
      {loading ? (
        <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-12 text-center text-sm text-slate-400">
          Loading bookings...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-12 text-center">
          <div className="w-10 h-10 rounded-full bg-white/[0.05] border border-white/[0.08] text-slate-400 flex items-center justify-center mx-auto mb-3">
            <ListChecks className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-white">No bookings in this view</p>
          <p className="text-xs text-slate-400 mt-1">
            Create a new venue request or switch your status filter.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const badge = getBadgeStyle(b.status);
            const priorityVal = b.priority_level ?? b.priority ?? 3;
            const canCancel = b.status === 'PENDING' || b.status === 'APPROVED';
            const needsAlternative = b.status === 'REJECTED' || b.status === 'PREEMPTED';
            const alternatives = alternativesMap[b.booking_id] || [];

            return (
              <div
                key={b.booking_id}
                className="rounded-xl bg-[#11141d] border border-white/[0.08] hover:border-white/[0.15] p-5 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-white">
                        {b.event_name}
                      </h2>
                      <span className={badge.pill}>
                        <span className={badge.dot} />
                        {b.status}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white/[0.05] text-slate-300 border border-white/[0.06] tabular-nums">
                        P{priorityVal}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        {b.venue_name}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        {formatTimeRange(b.start_ts, b.end_ts)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        {b.expected_attendees} attendees
                      </span>
                    </div>

                    {b.requester_name && user?.role === 'ADMIN' && (
                      <p className="text-xs text-slate-500">
                        Requested by {b.requester_name} ({b.requester_dept_name})
                      </p>
                    )}
                  </div>

                  {canCancel && (
                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCancel(b.booking_id)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-rose-400 bg-rose-500/5 border border-rose-500/20 hover:bg-rose-500/15 hover:border-rose-500/35 transition-colors cursor-pointer"
                      >
                        Cancel Request
                      </button>
                    </div>
                  )}
                </div>

                {needsAlternative && alternatives.length > 0 && (
                  <div className="mt-4 pt-3.5 border-t border-amber-500/20 bg-amber-500/[0.06] p-3.5 rounded-lg">
                    <p className="text-xs font-semibold text-amber-300 mb-2">
                      This slot was {b.status.toLowerCase()}. Available alternative venues for the same time:
                    </p>
                    <div className="space-y-2">
                      {alternatives.map((alt) => (
                        <div
                          key={alt.venue_id}
                          className="flex flex-wrap items-center justify-between gap-2 bg-[#0b0d13] border border-white/[0.08] px-3 py-2 rounded-lg text-xs"
                        >
                          <span className="text-slate-200">
                            <strong className="text-white">{alt.venue_name}</strong> (Cap: {alt.capacity}, {alt.location})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOneClickRebook(b, alt)}
                            className="bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold px-3 py-1 rounded-lg transition-colors cursor-pointer"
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
