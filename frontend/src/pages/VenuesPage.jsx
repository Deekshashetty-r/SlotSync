import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Users,
  ArrowRight,
  Plus,
  RotateCcw,
  Building2,
  Layers,
  Clock,
  Calendar,
  X,
} from 'lucide-react';
import { api } from '../services/api';

const VENUE_TYPE_LABELS = {
  AUDITORIUM: 'Auditorium',
  SEMINAR_HALL: 'Seminar Hall',
  LAB: 'Lab',
  CLASSROOM: 'Classroom',
};

function formatSlotTime(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function buildBookingUrl(venueId, date, startTime, endTime) {
  const params = new URLSearchParams({ venueId: String(venueId) });
  if (date) params.set('date', date);
  if (date && startTime) params.set('startTime', startTime);
  if (date && endTime) params.set('endTime', endTime);
  return `/book?${params.toString()}`;
}

export default function VenuesPage() {
  const [search, setSearch] = useState('');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [minCapacity, setMinCapacity] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const hasBothTimes = Boolean(selectedDate && startTime && endTime);
  const invalidTimeRange = hasBothTimes && endTime <= startTime;

  useEffect(() => {
    let cancelled = false;

    const filters = {};
    if (selectedDate) {
      filters.date = selectedDate;
      if (hasBothTimes && !invalidTimeRange) {
        filters.start_time = startTime;
        filters.end_time = endTime;
      }
    }

    api
      .getVenues(filters)
      .then((data) => {
        if (!cancelled) {
          setVenues(data.venues || []);
          setError('');
        }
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
  }, [selectedDate, startTime, endTime, hasBothTimes, invalidTimeRange]);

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

    let matchStatus = true;
    if (statusFilter !== 'ALL') {
      if (selectedDate) {
        const eff = v.date_availability || v.availability_status;
        if (statusFilter === 'BOOKED') {
          matchStatus = eff === 'BOOKED' || eff === 'PARTIALLY_BOOKED';
        } else {
          matchStatus = eff === statusFilter;
        }
      } else {
        if (statusFilter === 'BOOKED') {
          matchStatus = false;
        } else {
          matchStatus = v.availability_status === statusFilter;
        }
      }
    }

    const matchCap = v.capacity >= Number(minCapacity || 0);
    return matchSearch && matchBlock && matchType && matchStatus && matchCap;
  });

  const availableCount = selectedDate
    ? venues.filter((v) => v.date_availability === 'AVAILABLE').length
    : venues.filter((v) => v.availability_status === 'AVAILABLE').length;

  const hasActiveFilters =
    search !== '' ||
    blockFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    minCapacity !== '' ||
    selectedDate !== '';

  const clearDateFilter = () => {
    setSelectedDate('');
    setStartTime('');
    setEndTime('');
    if (statusFilter === 'BOOKED') {
      setStatusFilter('ALL');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setBlockFilter('ALL');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setMinCapacity('');
    setSelectedDate('');
    setStartTime('');
    setEndTime('');
  };

  const slotStartMs =
    hasBothTimes && !invalidTimeRange
      ? Date.parse(`${selectedDate}T${startTime}:00+05:30`)
      : null;
  const slotEndMs =
    hasBothTimes && !invalidTimeRange
      ? Date.parse(`${selectedDate}T${endTime}:00+05:30`)
      : null;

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
                {availableCount} of {venues.length} {selectedDate ? 'free' : 'available'}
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
      <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-4 mb-6 space-y-3">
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
              <option value="BOOKED">Booked</option>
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

        {/* Date & Optional Time Slot Row */}
        <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Check Date (IST)
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedDate(val);
                  if (!val) {
                    setStartTime('');
                    setEndTime('');
                    if (statusFilter === 'BOOKED') setStatusFilter('ALL');
                  }
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] pl-9 pr-3 py-2 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Start Time (Optional)
            </label>
            <input
              type="time"
              disabled={!selectedDate}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3 py-2 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              End Time (Optional)
            </label>
            <input
              type="time"
              disabled={!selectedDate}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0b0d13] px-3 py-2 text-sm text-slate-100 tabular-nums outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            />
          </div>

          <div className="lg:col-span-2 flex items-center">
            {selectedDate ? (
              <button
                type="button"
                onClick={clearDateFilter}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear date</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-500">
                Pick a date to check live slots
              </span>
            )}
          </div>
        </div>

        {invalidTimeRange && (
          <p className="text-xs text-amber-300">
            End time must be after start time to check an exact slot window (showing full-day availability).
          </p>
        )}

        {!loading && (
          <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="tabular-nums">
              Showing {filtered.length} of {venues.length} venues
              {selectedDate && ` • ${selectedDate}`}
              {hasBothTimes && !invalidTimeRange && ` (${startTime}–${endTime} IST)`}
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
            Try adjusting the date, capacity, or clearing your active filters.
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
            const isMaintenance = v.availability_status === 'UNDER_MAINTENANCE';
            const dateAvail = v.date_availability;
            const bookedSlots = v.booked_slots || [];

            let badgePill =
              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25';
            let badgeDot = 'w-1.5 h-1.5 rounded-full bg-emerald-400';
            let badgeLabel = 'Available';

            if (isMaintenance || dateAvail === 'UNDER_MAINTENANCE') {
              badgePill =
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25';
              badgeDot = 'w-1.5 h-1.5 rounded-full bg-rose-400';
              badgeLabel = 'Maintenance';
            } else if (selectedDate && dateAvail === 'BOOKED') {
              badgePill =
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25';
              badgeDot = 'w-1.5 h-1.5 rounded-full bg-rose-400';
              badgeLabel = 'Booked for slot';
            } else if (selectedDate && dateAvail === 'PARTIALLY_BOOKED') {
              badgePill =
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/25';
              badgeDot = 'w-1.5 h-1.5 rounded-full bg-amber-400';
              badgeLabel = `Booked · ${bookedSlots.length} slot${bookedSlots.length > 1 ? 's' : ''}`;
            } else if (selectedDate && dateAvail === 'AVAILABLE') {
              badgeLabel = hasBothTimes && !invalidTimeRange ? 'Free for slot' : 'Free all day';
            }

            const displaySlots =
              dateAvail === 'BOOKED' && slotStartMs !== null && slotEndMs !== null
                ? bookedSlots.filter(
                    (s) => Date.parse(s.start_ts) < slotEndMs && Date.parse(s.end_ts) > slotStartMs
                  )
                : bookedSlots;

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

                    <span className={badgePill}>
                      <span className={badgeDot} />
                      {badgeLabel}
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

                  {selectedDate && !isMaintenance && displaySlots.length > 0 && (
                    <div
                      className={`mt-3.5 rounded-lg border px-3 py-2 text-xs space-y-1 ${
                        dateAvail === 'BOOKED'
                          ? 'bg-rose-500/[0.06] border-rose-500/20 text-rose-200'
                          : 'bg-amber-500/[0.06] border-amber-500/20 text-amber-200'
                      }`}
                    >
                      <p className="font-semibold text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        <span>
                          {dateAvail === 'BOOKED' ? 'Conflicting Booking' : 'Booked Slots'}
                        </span>
                      </p>
                      {displaySlots.map((slot, idx) => (
                        <div key={idx} className="truncate tabular-nums text-[11px] opacity-90">
                          {formatSlotTime(slot.start_ts)} – {formatSlotTime(slot.end_ts)} •{' '}
                          {slot.event_name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3.5 border-t border-white/[0.06]">
                  {!isMaintenance ? (
                    <Link
                      to={buildBookingUrl(
                        v.venue_id,
                        selectedDate,
                        !invalidTimeRange ? startTime : '',
                        !invalidTimeRange ? endTime : ''
                      )}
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
