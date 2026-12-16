import React, { useEffect, useState } from 'react';
import { adminApi } from '../../services/adminApi';

export default function AuditLogViewer() {
  const [logs, setLogs] = useState([]);
  const [userFilter, setUserFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      try {
        const res = await adminApi.getAuditLogs();
        setLogs(res.data);
      } catch (err) {
        console.error('Failed to load audit logs:', err);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, []);

  const filteredLogs = logs.filter((log) => {
    const actor = log.user_name || log.actor_name || `User #${log.user_id}`;
    const matchesUser =
      !userFilter || actor.toLowerCase().includes(userFilter.toLowerCase());
    const matchesEntity = entityFilter === 'ALL' || log.entity_name === entityFilter;
    const matchesDate =
      !dateFilter ||
      new Date(log.timestamp).toISOString().slice(0, 10) === dateFilter;
    return matchesUser && matchesEntity && matchesDate;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit Log Viewer</h1>
        <p className="text-sm text-slate-500">
          Automatically populated by PostgreSQL database triggers on <code>booking</code>,{' '}
          <code>approval</code>, and <code>venue</code> mutations.
        </p>
      </div>

      {/* Filter Bar (User, Table/Entity, Date) */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="text"
          placeholder="Filter by user name..."
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="ALL">All Tables (Entities)</option>
          <option value="booking">booking</option>
          <option value="approval">approval</option>
          <option value="venue">venue</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={() => {
            setUserFilter('');
            setEntityFilter('ALL');
            setDateFilter('');
          }}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Reset Filters
        </button>
      </div>

      {/* Audit Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-slate-500">Loading audit logs...</div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No audit records match your filters.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp (IST)</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Table / Record</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Old → New Value (JSONB)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLogs.map((log) => (
                <tr key={log.audit_id} className="hover:bg-slate-50/70 align-top">
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'medium',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {log.user_name || log.actor_name || `User #${log.user_id ?? 'System'}`}
                  </td>
                  <td className="px-4 py-3">
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-indigo-700">
                      {log.entity_name} #{log.record_id}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        log.action === 'INSERT'
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.action === 'UPDATE'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-700">
                    {log.old_value && (
                      <div className="text-rose-700">- {JSON.stringify(log.old_value)}</div>
                    )}
                    {log.new_value && (
                      <div className="text-emerald-700">+ {JSON.stringify(log.new_value)}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}