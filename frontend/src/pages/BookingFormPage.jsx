import { useState } from 'react';
import { MOCK_VENUES, PRIORITY_LEVELS } from '../data/mockData';

export default function BookingFormPage({ bookings, setBookings }) {
    const [venueId, setVenueId] = useState(MOCK_VENUES[0].venue_id);
    const [eventName, setEventName] = useState('');
    const [eventType, setEventType] = useState('WORKSHOP');
    const [priorityLevel, setPriorityLevel] = useState(3);
    const [startTs, setStartTs] = useState('2026-12-17T10:00');
    const [endTs, setEndTs] = useState('2026-12-17T12:00');
    const [attendees, setAttendees] = useState(50);
    const [feedback, setFeedback] = useState(null);
    const [alternatives, setAlternatives] = useState([]);

    const submitBooking = (targetVenueId = Number(venueId)) => {
        const selectedVenue = MOCK_VENUES.find((v) => v.venue_id === Number(targetVenueId));
        setFeedback(null);
        setAlternatives([]);

        if (selectedVenue.availability_status !== 'AVAILABLE') {
            setFeedback({ type: 'error', text: 'Venue is currently UNDER_MAINTENANCE.' });
            return;
        }

        if (Number(attendees) > selectedVenue.capacity) {
            setFeedback({
                type: 'error',
                text: `Expected attendees (${attendees}) exceed venue capacity (${selectedVenue.capacity}).`,
            });
            return;
        }

        const newStart = new Date(startTs).getTime();
        const newEnd = new Date(endTs).getTime();
        if (newEnd <= newStart) {
            setFeedback({ type: 'error', text: 'End time must be after start time.' });
            return;
        }

        const hasOverlap = bookings.some((b) => {
            if (b.venue_id !== selectedVenue.venue_id || b.status !== 'APPROVED') return false;
            const bStart = new Date(b.start_ts).getTime();
            const bEnd = new Date(b.end_ts).getTime();
            return newStart < bEnd && newEnd > bStart;
        });

        if (hasOverlap) {
            const altVenues = MOCK_VENUES.filter(
                (v) =>
                    v.venue_id !== selectedVenue.venue_id &&
                    v.availability_status === 'AVAILABLE' &&
                    v.capacity >= Number(attendees)
            );
            setAlternatives(altVenues);
            setFeedback({
                type: 'error',
                text: 'Slot overlaps an APPROVED booking. Choose an alternative venue below or submit for admin review.',
            });
            return;
        }

        const created = {
            booking_id: Date.now(),
            venue_id: selectedVenue.venue_id,
            venue_name: selectedVenue.venue_name,
            event_name: eventName || `${eventType} Event`,
            priority_level: Number(priorityLevel),
            start_ts: startTs,
            end_ts: endTs,
            expected_attendees: Number(attendees),
            status: 'PENDING',
            remarks: 'Submitted via frontend',
        };

        setBookings([created, ...bookings]);
        setFeedback({ type: 'success', text: 'Booking request submitted (PENDING).' });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitBooking();
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-4">Request a Venue Booking</h1>

            {feedback && (
                <div
                    className={`p-3 rounded mb-4 text-sm ${feedback.type === 'error'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                >
                    {feedback.text}
                </div>
            )}

            {alternatives.length > 0 && (
                <div className="mb-4 p-4 border border-amber-300 bg-amber-50 rounded">
                    <p className="font-semibold text-sm mb-2">Suggested Alternative Venues:</p>
                    <div className="space-y-2">
                        {alternatives.map((alt) => (
                            <div key={alt.venue_id} className="flex items-center justify-between bg-white p-2 rounded border">
                                <span className="text-sm">
                                    {alt.venue_name} (Cap: {alt.capacity}, {alt.location})
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setVenueId(alt.venue_id);
                                        submitBooking(alt.venue_id);
                                    }}
                                    className="bg-blue-600 text-white text-xs px-3 py-1.5 rounded"
                                >
                                    One-Click Rebook
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 bg-white p-6 rounded shadow">
                <div>
                    <label className="block text-sm font-medium mb-1">Venue</label>
                    <select
                        value={venueId}
                        onChange={(e) => setVenueId(e.target.value)}
                        className="w-full border rounded px-3 py-2"
                    >
                        {MOCK_VENUES.map((v) => (
                            <option key={v.venue_id} value={v.venue_id}>
                                {v.venue_name} (Cap: {v.capacity})
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">Event Name</label>
                    <input
                        type="text"
                        required
                        value={eventName}
                        onChange={(e) => setEventName(e.target.value)}
                        className="w-full border rounded px-3 py-2"
                        placeholder="e.g., AI Workshop"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Event Type</label>
                        <input
                            type="text"
                            required
                            value={eventType}
                            onChange={(e) => setEventType(e.target.value)}
                            className="w-full border rounded px-3 py-2"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Priority Level</label>
                        <select
                            value={priorityLevel}
                            onChange={(e) => setPriorityLevel(e.target.value)}
                            className="w-full border rounded px-3 py-2"
                        >
                            {PRIORITY_LEVELS.map((p) => (
                                <option key={p.level} value={p.level}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Start Time</label>
                        <input
                            type="datetime-local"
                            required
                            value={startTs}
                            onChange={(e) => setStartTs(e.target.value)}
                            className="w-full border rounded px-3 py-2"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">End Time</label>
                        <input
                            type="datetime-local"
                            required
                            value={endTs}
                            onChange={(e) => setEndTs(e.target.value)}
                            className="w-full border rounded px-3 py-2"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">Expected Attendees</label>
                    <input
                        type="number"
                        min="1"
                        required
                        value={attendees}
                        onChange={(e) => setAttendees(e.target.value)}
                        className="w-full border rounded px-3 py-2"
                    />
                </div>

                <button
                    type="submit"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded font-medium"
                >
                    Submit Booking Request
                </button>
            </form>
        </div>
    );
}