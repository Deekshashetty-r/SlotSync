import React, { useState } from 'react';

export default function PreemptionModal({ request, onConfirm, onClose, loading }) {
  const [remarks, setRemarks] = useState(
    `Preempted by higher-priority event: ${request?.event_name || ''}`
  );

  if (!request) return null;

  const formatTime = (ts) =>
    new Date(ts).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-amber-200 overflow-hidden">
        {/* Header */}
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-4 flex items-center justify-between">
          <div>
            <span className="inline-block rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-semibold text-white uppercase tracking-wide">
              Priority Preemption Confirmation
            </span>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              Confirm Bumping Existing Approved Booking
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Rule Verification Banner */}
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-900">
            <p className="font-semibold">✓ Hybrid Preemption Rule Satisfied:</p>
            <ul className="mt-1 list-disc list-inside text-xs space-y-0.5 text-emerald-800">
              <li>
                Strictly higher priority: <strong>Level {request.priority_level}</strong> outranks{' '}
                <strong>Level {request.conflicting_priority_level}</strong>
              </li>
              <li>48-hour advance notice window satisfied (&gt; 48h before event start)</li>
              <li>Admin explicit confirmation required before database executes preemption</li>
            </ul>
          </div>

          {/* Side-by-Side Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Incoming Higher-Priority Request */}
            <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-4">
              <span className="text-xs font-bold uppercase text-indigo-700">
                Incoming Request (Will Be Approved)
              </span>
              <h3 className="mt-1 font-bold text-slate-900">{request.event_name}</h3>
              <p className="text-xs text-slate-600 mt-1">
                By: <strong>{request.requester_name}</strong> ({request.requester_dept_club})
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Priority: <strong className="text-indigo-700">P{request.priority_level} — {request.priority_name}</strong>
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Slot: {formatTime(request.start_ts)} → {formatTime(request.end_ts)}
              </p>
            </div>

            {/* Existing Approved Booking Being Bumped */}
            <div className="rounded-xl border-2 border-rose-200 bg-rose-50/40 p-4">
              <span className="text-xs font-bold uppercase text-rose-700">
                Existing Booking (Will Be Preempted)
              </span>
              <h3 className="mt-1 font-bold text-slate-900">
                {request.conflicting_event_name || `Booking #${request.conflicting_booking_id}`}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Affected Owner: <strong>{request.conflicting_user_name}</strong>
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Current Priority: <strong className="text-rose-700">Level {request.conflicting_priority_level}</strong>
              </p>
              <p className="text-xs text-rose-700 mt-1 font-medium">
                Status will change: APPROVED → PREEMPTED
              </p>
            </div>
          </div>

          {/* Suggested Alternative Venues for Affected User */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Alternative Free Venues Sent to Affected User ({request.conflicting_user_name})
            </h4>
            {request.suggested_alternatives && request.suggested_alternatives.length > 0 ? (
              <div className="space-y-2">
                {request.suggested_alternatives.map((alt) => (
                  <div
                    key={alt.venue_id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{alt.venue_name}</span>
                      <span className="ml-2 text-xs text-slate-500">({alt.venue_type})</span>
                      <p className="text-xs text-slate-500">{alt.location}</p>
                    </div>
                    <span className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
                      Cap: {alt.capacity}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Database trigger &amp; get_alternatives() will attach any available venues to the user&apos;s notification automatically.
              </p>
            )}
          </div>

          {/* Admin Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Admin Preemption Remarks (Recorded in approval &amp; audit_log)
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              placeholder="Explain why preemption is necessary..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(request.booking_id, remarks)}
            disabled={loading}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {loading ? 'Executing Preemption...' : 'Confirm Preemption & Approve'}
          </button>
        </div>
      </div>
    </div>
  );
}