import { useState } from 'react';
import { MOCK_VENUES } from '../data/mockData';

export default function VenuesPage() {
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [minCapacity, setMinCapacity] = useState(0);

    const filteredVenues = MOCK_VENUES.filter((v) => {
        const matchesType = typeFilter === 'ALL' || v.venue_type === typeFilter;
        const matchesStatus = statusFilter === 'ALL' || v.availability_status === statusFilter;
        const matchesCap = v.capacity >= Number(minCapacity || 0);
        return matchesType && matchesStatus && matchesCap;
    });

    return (
        <div className="max-w-5xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-4">Venues</h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 bg-gray-50 p-4 rounded">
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredVenues.map((venue) => (
                    <div key={venue.venue_id} className="border rounded p-4 bg-white shadow-sm">
                        <h2 className="text-lg font-semibold">{venue.venue_name}</h2>
                        <p className="text-sm text-gray-600">
                            {venue.venue_type} • {venue.location} • Capacity: {venue.capacity}
                        </p>
                        <span
                            className={`inline-block mt-2 px-2 py-1 text-xs rounded font-medium ${venue.availability_status === 'AVAILABLE'
                                    ? 'bg-green-100 text-green-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                        >
                            {venue.availability_status}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}