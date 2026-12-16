import React, { useEffect, useState } from 'react';
import { adminApi } from '../../services/adminApi';

export default function AdminDashboard({ onNavigate }) {
  const [liveVenues, setLiveVenues] = useState([]);
  const [pendingQueue, setPendingQueue] = useState([]);
  const [utilization, setUtilization] = useState([]);
  const [isMock, setIsMock] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [availRes, queueRes, reportsRes] = await Promise.all([
          adminApi.getLiveAvailability(),
          adminApi.getPendingQueue(),
          adminApi.getReports(),
        ]);
        setLiveVenues(availRes.data);
        setPendingQueue(queueRes.data);
        setUtilization(reportsRes.utilization);
        setIsMock(availRes.isMock || queueRes.isMock || reportsRes.isMock);
      } catch (err) {
        console.error('Failed to load admin dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const pendingCount = pendingQueue.length;
  const approvedTotal = utilization.reduce((sum, v) => sum + Number(v.approved_bookings || 0), 0);
  const preemptedTotal = utilization.reduce((sum, v) => sum + Number(v.preempted_bookings || 0), 0);
  const avgUtilization =
    utilization.length > 0
      ? (
          utilization.reduce((sum, v) => sum + Number(v.avg_capacity_fill_pct || 0), 0) /
          utilization.length
        ).toFixed(1)
      : '0.0';

  const statusBadge = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'OCCUPIED':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-rose-100 text-rose-800 border-rose-200';
    }
  };

  if (loading) {
    return <div className="p-8 text-slate-500">Loading SlotSync Admin Overview...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Real-time overview powered by <code className="text-indigo-600">v_live_availability</code>,{' '}
            <code className="text-indigo-600">v_pending_queue</code> &amp;{' '}
            <code className="text-indigo-600">v_venue_utilization</code>
          </p>
        </div>
        {isMock && (
          <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
            Demo Preview Mode (Mock Data)
          </span>
        )}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate?.('queue')}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300 transition"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pending Requests
          </p>
          <p className="mt-2 text-3xl font-extrabold text-indigo-600">{pendingCount}</p>
          <p className="mt-1 text-xs text-slate-500">Ranked by priority &amp; FCFS →</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Approved Bookings
          </p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">{approvedTotal}</p>
          <p className="mt-1 text-xs text-slate-500">Protected by GiST exclusion</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Preempted Bookings
          </p>
          <p className="mt-2 text-3xl font-extrabold text-amber-600">{preemptedTotal}</p>
          <p className="mt-1 text-xs text-slate-500">Bumped via &gt;48h priority rule</p>
        </div>

        <div
          onClick={() => onNavigate?.('reports')}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300 transition"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Avg Venue Utilization
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{avgUtilization}%</p>
          <p className="mt-1 text-xs text-slate-500">View detailed reports →</p>
        </div>
      </div>

      {/* Live Venue Availability Grid (v_live_availability) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Live Venue Status</h2>
            <p className="text-xs text-slate-500">
              Directly queried from SQL View <code>v_live_availability</code>
            </p>
          </div>
          <button
            onClick={() => onNavigate?.('venues')}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Manage Venues
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6">
          {liveVenues.map((v) => (
            <div
              key={v.venue_id}
              className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between bg-slate-50/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{v.venue_name}</h3>
                  <p className="text-xs text-slate-500">
                    {v.venue_type} • Cap: {v.capacity} • {v.location}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge(
                    v.live_status
                  )}`}
                >
                  {v.live_status.replace('_', ' ')}
                </span>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-200/80 text-xs text-slate-600">
                {v.live_status === 'OCCUPIED' ? (
                  <p>
                    Ongoing: <strong>{v.current_event_name}</strong> ({v.current_booked_by})
                  </p>
                ) : v.live_status === 'UNDER_MAINTENANCE' ? (
                  <p className="text-rose-700 font-medium">Blocked for maintenance</p>
                ) : (
                  <p className="text-emerald-700 font-medium">Free right now</p>
                )}
                {v.next_event_name && (
                  <p className="mt-1 text-slate-500">
                    Next up: {v.next_event_name} at{' '}
                    {new Date(v.next_booked_at).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}