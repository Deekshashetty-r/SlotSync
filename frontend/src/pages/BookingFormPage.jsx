import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MOCK_VENUES } from '../data/mockData';

export default function BookingFormPage({ bookings = [], onAddBooking }) {
    const navigate = useNavigate();
    const [venueId, setVenueId] = useState(MOCK_VENUES[0].venue_id);
    const [eventName, setEventName] = useState('');
    const [eventType, setEventType] = useState('WORKSHOP');
    const [priority, setPriority] = useState(3);
    const [startTime, setStartTime] = useState('2026-12-17T10:00');
    const [endTime, setEndTime] = useState('2026-12-17T12:00');
    const [attendees, setAttendees] = useState(50);
    const [error, setError] = useState('');
    const [suggestedVenue, setSuggestedVenue] = useState(null);

    const selectedVenue = MOCK_VENUES.find((v) => v.venue_id === Number(venueId));

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');
        setSuggestedVenue(null);

        if (selectedVenue && Number(attendees) > selectedVenue.capacity) {
            setError(`Capacity exceeded! ${selectedVenue.venue_name} only holds ${selectedVenue.capacity} seats.`);
            return;
        }

        const start = new Date(startTime);
        const end = new Date(endTime);
        if (end <= start) {
            setError('End time must be after start time.');
            return;
        }

        const hasClash = bookings.some((b) => {
            if (b.status === 'CANCELLED' || b.status === 'REJECTED') return false;
            if (b.venue_id !== Number(venueId)) return false;
            const bStart = new Date(b.start_ts);
            const bEnd = new Date(b.end_ts);
            return start < bEnd && end > bStart;
        });

        if (hasClash) {
            const alt = MOCK_VENUES.find(
                (v) =>
                    v.venue_id !== Number(venueId) &&
                    v.availability_status === 'AVAILABLE' &&
                    v.capacity >= Number(attendees)
            );
            setError(`Time slot clash detected for ${selectedVenue.venue_name}!`);
            if (alt) setSuggestedVenue(alt);
            return;
        }

        onAddBooking({
            booking_id: Date.now(),
            venue_id: Number(venueId),
            venue_name: selectedVenue.venue_name,
            event_name: eventName,
            event_type: eventType,
            priority: Number(priority),
            start_ts: startTime,
            end_ts: endTime,
            expected_attendees: Number(attendees),
            status: 'PENDING',
            admin_remarks: 'Waiting for admin approval',
        });

        navigate('/my-bookings');
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Request a Venue Booking</h1>
                <p className="text-slate-600 text-sm mt-1">Fill in your event details below to reserve a campus space.</p>
            </div>

            <div className="rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm p-6 sm:p-8">
                {error && (
                    <div className="mb-5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                        <p className="font-semibold">{error}</p>
                        {suggestedVenue && (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <span>Suggested alternative: <strong>{suggestedVenue.venue_name}</strong> ({suggestedVenue.capacity} seats)</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setVenueId(suggestedVenue.venue_id);
                                        setError('');
                                        setSuggestedVenue(null);
                                    }}
                                    className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-all"
                                >
                                    Switch Venue
                                </button>
                            </div>
                        )}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">Venue</label>
                        <select
                            value={venueId}
                            onChange={(e) => setVenueId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                        >
                            {MOCK_VENUES.map((v) => (
                                <option key={v.venue_id} value={v.venue_id}>
                                    {v.venue_name} (Cap: {v.capacity})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">Event Name</label>
                        <input
                            type="text"
                            required
                            value={eventName}
                            onChange={(e) => setEventName(e.target.value)}
                            placeholder="e.g., AI Workshop"
                            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">Event Type</label>
                            <input
                                type="text"
                                required
                                value={eventType}
                                onChange={(e) => setEventType(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">Priority Level</label>
                            <select
                                value={priority}
                                onChange={(e) => setPriority(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                            >
                                <option value="1">1 - Critical Academic / Exam</option>
                                <option value="2">2 - Department Event</option>
                                <option value="3">3 - Major Club Event</option>
                                <option value="4">4 - Casual Meetup</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">Start Time</label>
                            <input
                                type="datetime-local"
                                required
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">End Time</label>
                            <input
                                type="datetime-local"
                                required
                                value={endTime}
                                onChange={(e) => setEndTime(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">Expected Attendees</label>
                        <input
                            type="number"
                            min="1"
                            required
                            value={attendees}
                            onChange={(e) => setAttendees(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <button
                        type="submit"
                        className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold rounded-xl shadow-md shadow-indigo-500/25 transition-all"
                    >
                        Submit Booking Request
                    </button>
                </form>
            </div>
        </div>
    );
}