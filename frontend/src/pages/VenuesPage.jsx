import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Users, ArrowRight, Plus, RotateCcw, Building2, Layers } from 'lucide-react';
import { api } from '../services/api';

const VENUE_TYPE_LABELS = {
  AUDITORIUM: 'Auditorium',
  SEMINAR_HALL: 'Seminar Hall',
  LAB: 'Lab',
  CLASSROOM: 'Classroom',
};

export default function VenuesPage() {
  const [search, setSearch] = useState('');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [minCapacity, setMinCapacity] = useState('');
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .getVenues()
      .then((data) => {
        if (!cancelled) setVenues(data.venues || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load venues');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const query = search.trim().toLowerCase();

  const filtered = venues.filter((v) => {
    const matchSearch =
      !query ||
      v.venue_name.toLowerCase().includes(query) ||
      v.location.toLowerCase().includes(query) ||
      (v.managed_by_dept_name && v.managed_by_dept_name.toLowerCase().includes(query));
    const matchBlock =
      blockFilter === 'ALL' || v.location.toLowerCase().includes(blockFilter.toLowerCase());
    const matchType = typeFilter === 'ALL' || v.venue_type === typeFilter;
    const matchStatus = statusFilter === 'ALL' || v.availability_status === statusFilter;
    const matchCap = v.capacity >= Number(minCapacity || 0);
    return matchSearch && matchBlock && matchType && matchStatus && matchCap;
  });

  const availableCount = venues.filter(
    (v) => v.availability_status === 'AVAILABLE'
  ).length;

  const hasActiveFilters =
    search !== '' ||
    blockFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    minCapacity !== '';

  const resetFilters = () => {
    setSearch('');
    setBlockFilter('ALL');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setMinCapacity('');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
              Campus Venues
            </h1>
            {!loading && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-white/[0.05] text-slate-300 border border-white/[0.08] tabular-nums">
                {availableCount} of {venues.length} available
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400">
            Browse auditoriums, seminar halls, labs, and classrooms across SJEC blocks.
          </p>
        </div>

        <Link
          to="/book"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs shadow-indigo-500/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Book a Venue</span>
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g., 3609, Prerana, DBMS..."
                className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Block
            </label>
            <select
              value={blockFilter}
              onChange={(e) => setBlockFilter(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
            >
              <option value="ALL">All Blocks</option>
              <option value="1st Block">1st Block</option>
              <option value="2nd Block">2nd Block</option>
              <option value="3rd Block">3rd Block</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Venue Type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
            >
              <option value="ALL">All Types</option>
              <option value="AUDITORIUM">Auditorium</option>
              <option value="SEMINAR_HALL">Seminar Hall</option>
              <option value="LAB">Lab</option>
              <option value="CLASSROOM">Classroom</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Availability
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
            >
              <option value="ALL">All Statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="UNDER_MAINTENANCE">Under Maintenance</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Min Capacity
            </label>
            <input
              type="number"
              min="0"
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
              placeholder="e.g. 50"
              className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
            />
          </div>
        </div>

        {!loading && (
          <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
            <span className="tabular-nums">
              Showing {filtered.length} of {venues.length} venues
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Venue Grid */}
      {loading ? (
        <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-12 text-center text-sm text-slate-400">
          Loading campus venues...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-12 text-center">
          <div className="w-10 h-10 rounded-full bg-white/[0.05] border border-white/[0.08] text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Building2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-white">No venues match your filters</p>
          <p className="text-xs text-slate-400 mt-1">
            Try lowering the minimum capacity or clearing your active filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((v) => {
            const isAvailable = v.availability_status === 'AVAILABLE';
            return (
              <div
                key={v.venue_id}
                className="group rounded-xl bg-[#11141d] border border-white/[0.08] hover:border-white/[0.16] ring-1 ring-inset ring-white/[0.02] transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/[0.05] text-slate-300 border border-white/[0.06]">
                      {VENUE_TYPE_LABELS[v.venue_type] || v.venue_type}
                    </span>

                    <span
                      className={
                        isAvailable
                          ? 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                          : 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25'
                      }
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isAvailable ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      {isAvailable ? 'Available' : 'Maintenance'}
                    </span>
                  </div>

                  <h2 className="text-base font-semibold text-white tracking-tight">
                    {v.venue_name}
                  </h2>

                  <div className="mt-3 space-y-1.5 text-sm text-slate-400">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>{v.location}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="tabular-nums">Capacity: {v.capacity} seats</span>
                    </div>
                    {v.managed_by_dept_name && (
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">Managed by: {v.managed_by_dept_name}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-white/[0.06]">
                  {isAvailable ? (
                    <Link
                      to={`/book?venueId=${v.venue_id}`}
                      className="inline-flex items-center justify-between w-full text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                    >
                      <span>Request booking for this venue</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  ) : (
                    <span className="block text-xs text-slate-500 font-medium">
                      Temporarily unavailable for booking
                    </span>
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
