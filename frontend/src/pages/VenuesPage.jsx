import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function VenuesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [minCapacity, setMinCapacity] = useState(0);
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

  const query = searchQuery.trim().toLowerCase();

  const filteredVenues = venues.filter((v) => {
    const matchesSearch =
      !query ||
      v.venue_name.toLowerCase().includes(query) ||
      v.location.toLowerCase().includes(query) ||
      (v.managed_by_dept_name && v.managed_by_dept_name.toLowerCase().includes(query));
    const matchesBlock =
      blockFilter === 'ALL' || v.location.toLowerCase().includes(blockFilter.toLowerCase());
    const matchesType = typeFilter === 'ALL' || v.venue_type === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || v.availability_status === statusFilter;
    const matchesCap = v.capacity >= Number(minCapacity || 0);
    return matchesSearch && matchesBlock && matchesType && matchesStatus && matchesCap;
  });

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h1 className="text-2xl font-bold">Venues</h1>
        {!loading && (
          <span className="text-sm text-gray-600">
            Showing {filteredVenues.length} of {venues.length} venues
          </span>
        )}
      </div>

      {loading && <p className="text-gray-600 mb-4">Loading venues...</p>}
      {error && <p className="text-red-600 mb-4">{error}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6 bg-gray-50 p-4 rounded border border-gray-200">
        <div>
          <label className="block text-sm font-medium mb-1">Search</label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="e.g., 3609, Prerana, DBMS..."
            className="w-full border rounded px-3 py-2 bg-white"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Block</label>
          <select
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white"
          >
            <option value="ALL">All Blocks</option>
            <option value="1st Block">1st Block</option>
            <option value="2nd Block">2nd Block</option>
            <option value="3rd Block">3rd Block</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Venue Type</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white"
          >
            <option value="ALL">All Types</option>
            <option value="AUDITORIUM">Auditorium</option>
            <option value="SEMINAR_HALL">Seminar Hall</option>
            <option value="LAB">Lab</option>
            <option value="CLASSROOM">Classroom</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Availability</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white"
          >
            <option value="ALL">All</option>
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="UNDER_MAINTENANCE">UNDER_MAINTENANCE</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Minimum Capacity</label>
          <input
            type="number"
            min="0"
            value={minCapacity}
            onChange={(e) => setMinCapacity(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white"
          />
        </div>
      </div>

      {!loading && filteredVenues.length === 0 ? (
        <p className="text-gray-600 bg-white p-6 rounded shadow">
          No venues match the current filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVenues.map((venue) => (
            <div key={venue.venue_id} className="border rounded p-4 bg-white shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">{venue.venue_name}</h2>
              <p className="text-sm text-gray-600 mt-1">
                {venue.venue_type} • {venue.location} • Capacity: {venue.capacity}
              </p>
              {venue.managed_by_dept_name && (
                <p className="text-xs text-gray-500 mt-1">
                  Managed by: {venue.managed_by_dept_name}
                </p>
              )}
              <span
                className={`inline-block mt-2 px-2 py-1 text-xs rounded font-medium ${
                  venue.availability_status === 'AVAILABLE'
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {venue.availability_status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
