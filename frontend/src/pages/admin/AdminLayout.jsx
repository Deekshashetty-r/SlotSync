import React, { useState } from 'react';
import AdminDashboard from './AdminDashboard';
import ApprovalQueue from './ApprovalQueue';
import VenueManagement from './VenueManagement';
import AuditLogViewer from './AuditLogViewer';
import AdminReports from './AdminReports';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard Overview' },
  { id: 'queue', label: 'Approval Queue' },
  { id: 'venues', label: 'Venue Management' },
  { id: 'audit', label: 'Audit Log Viewer' },
  { id: 'reports', label: 'DBMS Reports' },
];

export default function AdminLayout() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white shrink-0 flex flex-col justify-between">
        <div className="p-5">
          <div className="flex items-center gap-2.5 pb-5 border-b border-slate-800">
            <div className="h-8 w-8 rounded-lg bg-indigo-500 flex items-center justify-center font-extrabold text-white">
              S
            </div>
            <div>
              <span className="font-bold tracking-tight text-white block leading-none">
                SlotSync Admin
              </span>
              <span className="text-[11px] text-slate-400">DBMS Control Panel</span>
            </div>
          </div>

          <nav className="mt-5 space-y-1.5">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                  activeTab === item.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-5 border-t border-slate-800 text-xs text-slate-400">
          PostgreSQL 16 • Hybrid FCFS + Priority Engine
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl">
        {activeTab === 'dashboard' && <AdminDashboard onNavigate={setActiveTab} />}
        {activeTab === 'queue' && <ApprovalQueue />}
        {activeTab === 'venues' && <VenueManagement />}
        {activeTab === 'audit' && <AuditLogViewer />}
        {activeTab === 'reports' && <AdminReports />}
      </main>
    </div>
  );
}