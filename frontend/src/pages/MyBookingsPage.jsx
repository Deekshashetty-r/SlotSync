import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Users, MapPin, Plus, ListChecks, MessageSquare } from 'lucide-react';

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'CLOSED', label: 'Cancelled / Rejected' },
];

export default function MyBookingsPage({ bookings = [], onCancel }) {
  const [statusFilter, setStatusFilter] = useState('ALL');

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
    const datePart = start.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const startTime = start.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    const endTime = end.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${datePart} • ${startTime} – ${endTime}`;
  };

  const counts = {
    ALL: bookings.length,
    APPROVED: bookings.filter((b) => b.status === 'APPROVED').length,
    PENDING: bookings.filter((b) => b.status === 'PENDING').length,
    CLOSED: bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'REJECTED').length,
  };

  const filtered = bookings.filter((b) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'CLOSED') return b.status === 'CANCELLED' || b.status === 'REJECTED';
    return b.status === statusFilter;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
            My Bookings
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track approval status, schedule details, and admin remarks.
          </p>
        </div>

        <Link
          to="/book"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs shadow-indigo-500/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Request</span>
        </Link>
      </div>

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
      {filtered.length === 0 ? (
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
            const priorityVal = b.priority ?? b.priority_level ?? 3;
            const remarksVal = b.admin_remarks ?? b.remarks;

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

                    {remarksVal && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-slate-400 pt-1">
                        <MessageSquare className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          <span className="font-medium text-slate-300">Remarks:</span>{' '}
                          {remarksVal}
                        </span>
                      </div>
                    )}
                  </div>

                  {b.status !== 'CANCELLED' && b.status !== 'REJECTED' && (
                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={() => onCancel && onCancel(b.booking_id)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-rose-400 bg-rose-500/5 border border-rose-500/20 hover:bg-rose-500/15 hover:border-rose-500/35 transition-colors cursor-pointer"
                      >
                        Cancel Request
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
