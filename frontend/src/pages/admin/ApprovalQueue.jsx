import React, { useEffect, useState } from 'react';
import { adminApi } from '../../services/adminApi';
import PreemptionModal from '../../components/admin/PreemptionModal';

export default function ApprovalQueue() {
  const [queue, setQueue] = useState([]);
  const [remarksMap, setRemarksMap] = useState({});
  const [selectedPreemption, setSelectedPreemption] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadQueue() {
    setLoading(true);
    try {
      const res = await adminApi.getPendingQueue();
      setQueue(res.data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQueue();
  }, []);

  const handleApproveClick = async (item) => {
    // If preemption is required, open the confirmation modal first
    if (item.conflict_status === 'PREEMPTION_REQUIRED' && item.is_preemption_eligible) {
      setSelectedPreemption(item);
      return;
    }

    setActionLoading(true);
    setFeedback(null);
    try {
      const remarks = remarksMap[item.booking_id] || 'Approved by Admin';
      const res = await adminApi.approveBooking(item.booking_id, remarks, false);
      setFeedback({ type: 'success', text: res.data.message || `Booking #${item.booking_id} approved.` });
      setQueue((prev) => prev.filter((q) => q.booking_id !== item.booking_id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmPreemption = async (bookingId, remarks) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await adminApi.approveBooking(bookingId, remarks, true);
      setFeedback({
        type: 'success',
        text: res.data.message || `Booking #${bookingId} approved via preemption!`,
      });
      setQueue((prev) => prev.filter((q) => q.booking_id !== bookingId));
      setSelectedPreemption(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectClick = async (item) => {
    const remarks = remarksMap[item.booking_id]?.trim();
    if (!remarks) {
      setFeedback({
        type: 'error',
        text: 'Please enter rejection remarks before rejecting a booking request.',
      });
      return;
    }

    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await adminApi.rejectBooking(item.booking_id, remarks);
      setFeedback({ type: 'success', text: res.data.message || `Booking #${item.booking_id} rejected.` });
      setQueue((prev) => prev.filter((q) => q.booking_id !== item.booking_id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const priorityBadge = (level) => {
    const colors = {
      1: 'bg-rose-100 text-rose-800 border-rose-200',
      2: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      3: 'bg-amber-100 text-amber-800 border-amber-200',
      4: 'bg-slate-100 text-slate-700 border-slate-200',
    };
    return colors[level] || colors[4];
  };

  const formatSlot = (start, end) => {
    const s = new Date(start).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
    const e = new Date(end).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
    return `${s} – ${e}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ranked Approval Queue</h1>
          <p className="text-sm text-slate-500">
            Ordered by <code className="text-indigo-600">RANK() OVER (PARTITION BY venue_id ORDER BY priority_level, request_timestamp)</code>
          </p>
        </div>
        <button
          onClick={loadQueue}
          className="self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Refresh Queue
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-slate-500">Loading ranked queue...</div>
      ) : queue.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          No pending booking requests in the queue.
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((item) => (
            <div
              key={item.booking_id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              {/* Top Row: Rank Badge + Event + Priority */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-900 text-white">
                    <span className="text-[10px] uppercase tracking-wider text-slate-300">Rank</span>
                    <span className="text-base font-extrabold">#{item.venue_queue_rank}</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{item.event_name}</h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${priorityBadge(
                          item.priority_level
                        )}`}
                      >
                        P{item.priority_level}: {item.priority_name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Venue: <strong>{item.venue_name}</strong> ({item.venue_type}) • Slot:{' '}
                      <strong>{formatSlot(item.start_ts, item.end_ts)}</strong> • Attendees:{' '}
                      <strong>{item.expected_attendees}/{item.venue_capacity}</strong>
                    </p>
                    <p className="text-xs text-slate-500">
                      Requested by <strong>{item.requester_name}</strong> ({item.requester_dept_club})
                    </p>
                  </div>
                </div>

                {/* Conflict / Preemption Status Tag */}
                <div>
                  {item.conflict_status === 'PREEMPTION_REQUIRED' && (
                    <span className="inline-flex items-center rounded-lg bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-900">
                      ⚡ Preemption Required (Bumps P{item.conflicting_priority_level})
                    </span>
                  )}
                  {item.conflict_status === 'BLOCKED_WITHIN_48H' && (
                    <span className="inline-flex items-center rounded-lg bg-rose-100 border border-rose-300 px-3 py-1 text-xs font-bold text-rose-900">
                      ⛔ Blocked (&lt;48h to Approved Booking)
                    </span>
                  )}
                  {item.conflict_status === 'BLOCKED_EQUAL_OR_LOWER_PRIORITY' && (
                    <span className="inline-flex items-center rounded-lg bg-rose-100 border border-rose-300 px-3 py-1 text-xs font-bold text-rose-900">
                      ⛔ Clashes with Equal/Higher Approved Booking
                    </span>
                  )}
                  {item.conflict_status === 'CLEAR' && (
                    <span className="inline-flex items-center rounded-lg bg-emerald-100 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                      ✓ Slot Free
                    </span>
                  )}
                </div>
              </div>

              {/* Visible Reason for Rank (Explicit Member D Deliverable) */}
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3.5 py-2 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-slate-900">Why Rank #{item.venue_queue_rank}:</strong>{' '}
                  {item.rank_reason}
                </span>
                {item.conflicting_event_name && (
                  <span className="text-amber-800 font-medium">
                    Clashes with: &ldquo;{item.conflicting_event_name}&rdquo; ({item.conflicting_user_name})
                  </span>
                )}
              </div>

              {/* Action Bar: Remarks + Approve/Preempt + Reject */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <input
                  type="text"
                  value={remarksMap[item.booking_id] || ''}
                  onChange={(e) =>
                    setRemarksMap((prev) => ({ ...prev, [item.booking_id]: e.target.value }))
                  }
                  placeholder="Enter admin remarks (required for rejection)..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      actionLoading ||
                      item.conflict_status === 'BLOCKED_WITHIN_48H' ||
                      item.conflict_status === 'BLOCKED_EQUAL_OR_LOWER_PRIORITY'
                    }
                    onClick={() => handleApproveClick(item)}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${
                      item.conflict_status === 'PREEMPTION_REQUIRED'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {item.conflict_status === 'PREEMPTION_REQUIRED'
                      ? 'Review Preemption'
                      : 'Approve'}
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleRejectClick(item)}
                    className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preemption Confirmation Screen */}
      <PreemptionModal
        request={selectedPreemption}
        loading={actionLoading}
        onClose={() => setSelectedPreemption(null)}
        onConfirm={handleConfirmPreemption}
      />
    </div>
  );
}