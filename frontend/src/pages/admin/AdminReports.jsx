import React, { useEffect, useState } from 'react';
import { adminApi } from '../../services/adminApi';

export default function AdminReports() {
  const [utilization, setUtilization] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [clashes, setClashes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReports() {
      try {
        const res = await adminApi.getReports();
        setUtilization(res.utilization);
        setDepartments(res.departments);
        setClashes(res.clashes);
      } catch (err) {
        console.error('Failed to load reports:', err);
      } finally {
        setLoading(false);
      }
    }
    loadReports();
  }, []);

  if (loading) {
    return <div className="p-8 text-slate-500">Generating DBMS analytical reports...</div>;
  }

  const maxHours = Math.max(...utilization.map((u) => Number(u.total_approved_hours || 0)), 1);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Analytical Reports</h1>
        <p className="text-sm text-slate-500">
          Powered by SQL Views (<code>v_venue_utilization</code>, <code>v_dept_usage</code>) and
          4+ table CTE/HAVING queries (<code>db/reports.sql</code>).
        </p>
      </div>

      {/* 1. Venue Utilization Bar Chart (v_venue_utilization) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            1. Venue Utilization (<code>v_venue_utilization</code>)
          </h2>
          <p className="text-xs text-slate-500">
            Total approved hours and average seat fill-rate per venue
          </p>
        </div>

        <div className="space-y-4">
          {utilization.map((v) => {
            const pct = Math.round((Number(v.total_approved_hours) / maxHours) * 100);
            return (
              <div key={v.venue_id} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between text-sm">
                  <span className="font-semibold text-slate-800">
                    {v.venue_name}{' '}
                    <span className="text-xs font-normal text-slate-500">({v.venue_type})</span>
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    <strong>{v.total_approved_hours} hrs</strong> ({v.approved_bookings} approved,{' '}
                    {v.preempted_bookings} preempted) • Avg Fill: {v.avg_capacity_fill_pct}%
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Department & Club Usage Table (v_dept_usage) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            2. Department &amp; Club Usage (<code>v_dept_usage</code>)
          </h2>
          <p className="text-xs text-slate-500">
            Multi-table aggregation across <code>department_club</code>, <code>app_user</code>,{' '}
            <code>booking</code>, <code>event</code>, and <code>event_priority</code>
          </p>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Department / Club</th>
              <th className="px-5 py-3">Entity</th>
              <th className="px-5 py-3">Requests</th>
              <th className="px-5 py-3">Approved</th>
              <th className="px-5 py-3">Preempted</th>
              <th className="px-5 py-3">Approved Hours</th>
              <th className="px-5 py-3">Avg Priority</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {departments.map((d) => (
              <tr key={d.dept_id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-semibold text-slate-900">{d.dept_club_name}</td>
                <td className="px-5 py-3.5 text-xs text-slate-600">{d.entity_type}</td>
                <td className="px-5 py-3.5">{d.total_requests}</td>
                <td className="px-5 py-3.5 font-semibold text-emerald-700">{d.approved_bookings}</td>
                <td className="px-5 py-3.5 text-amber-700">{d.preempted_bookings}</td>
                <td className="px-5 py-3.5 font-bold text-slate-900">{d.total_approved_hours}h</td>
                <td className="px-5 py-3.5 text-slate-600">P{d.avg_priority_level ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 3. Most-Clashed Slots (4-Table CTE + GROUP BY + HAVING Query) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            3. Most-Clashed Venues &amp; Time Windows
          </h2>
          <p className="text-xs text-slate-500">
            Detected via self-join with PostgreSQL range overlap operator (<code>&amp;&amp;</code>)
            and <code>GROUP BY / HAVING</code>
          </p>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Venue</th>
              <th className="px-5 py-3">Peak Day &amp; Hour</th>
              <th className="px-5 py-3">Clash Pairs</th>
              <th className="px-5 py-3">Involved Requests</th>
              <th className="px-5 py-3">Sample Competing Events</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {clashes.map((c, idx) => (
              <tr key={idx} className="hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-semibold text-slate-900">
                  {c.venue_name}{' '}
                  <span className="block text-xs font-normal text-slate-500">{c.managed_by}</span>
                </td>
                <td className="px-5 py-3.5 text-slate-700">
                  {c.day_name?.trim()} @ {String(c.hour_of_day).padStart(2, '0')}:00 IST
                </td>
                <td className="px-5 py-3.5">
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                    {c.total_clash_pairs} clashes
                  </span>
                </td>
                <td className="px-5 py-3.5 text-slate-700">{c.involved_requests}</td>
                <td className="px-5 py-3.5 text-xs text-slate-600">{c.sample_events}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}