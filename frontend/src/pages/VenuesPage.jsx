import { useState } from 'react';
import { MOCK_VENUES } from '../data/mockData';

export default function VenuesPage() {
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [minCapacity, setMinCapacity] = useState(0);

    const filtered = MOCK_VENUES.filter((v) => {
        const matchType = typeFilter === 'ALL' || v.venue_type === typeFilter;
        const matchStatus = statusFilter === 'ALL' || v.availability_status === statusFilter;
        const matchCap = v.capacity >= Number(minCapacity || 0);
        return matchType && matchStatus && matchCap;
    });

    return (
        <div className="max-w-6xl mx-auto p-6">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Campus Venues</h1>
                <p className="text-slate-600 text-sm mt-1">Browse auditoriums, seminar halls, and classrooms available for booking.</p>
            </div>

            {/* Filter Bar */}
            <div className="rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm p-5 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Venue Type</label>
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                    >
                        <option value="ALL">All Types</option>
                        <option value="AUDITORIUM">Auditorium</option>
                        <option value="SEMINAR_HALL">Seminar Hall</option>
                        <option value="CLASSROOM">Classroom</option>
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Availability</label>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                    >
                        <option value="ALL">All</option>
                        <option value="AVAILABLE">Available</option>
                        <option value="UNDER_MAINTENANCE">Under Maintenance</option>
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Minimum Capacity</label>
                    <input
                        type="number"
                        min="0"
                        value={minCapacity}
                        onChange={(e) => setMinCapacity(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                    />
                </div>
            </div>

            {/* Venue Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map((v) => {
                    const isAvailable = v.availability_status === 'AVAILABLE';
                    return (
                        <div
                            key={v.venue_id}
                            className="rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 p-5 flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                    <h2 className="text-lg font-bold text-slate-900">{v.venue_name}</h2>
                                </div>
                                <p className="text-sm text-slate-600">{v.venue_type.replace('_', ' ')} • {v.location}</p>
                                <p className="text-sm font-medium text-slate-700 mt-1">Capacity: {v.capacity} seats</p>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-100">
                                <span
                                    className={
                                        isAvailable
                                            ? 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200'
                                    }
                                >
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-500' : 'bg-rose-500'}`}
                                    />
                                    {v.availability_status.replace('_', ' ')}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}