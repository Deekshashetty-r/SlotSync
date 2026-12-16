import { MOCK_VENUES } from '../data/mockData';

export default function MyBookingsPage({ bookings, setBookings }) {
    const handleCancel = (bookingId) => {
        setBookings((prev) =>
            prev.map((b) =>
                b.booking_id === bookingId
                    ? { ...b, status: 'CANCELLED', remarks: 'Cancelled by user' }
                    : b
            )
        );
    };

    const handleOneClickRebook = (oldBooking, altVenue) => {
        const newBooking = {
            booking_id: Date.now(),
            venue_id: altVenue.venue_id,
            venue_name: altVenue.venue_name,
            event_name: oldBooking.event_name,
            priority_level: oldBooking.priority_level,
            start_ts: oldBooking.start_ts,
            end_ts: oldBooking.end_ts,
            expected_attendees: oldBooking.expected_attendees,
            status: 'PENDING',
            remarks: `Rebooked from ${oldBooking.venue_name}`,
        };
        setBookings((prev) => [newBooking, ...prev]);
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'APPROVED':
                return 'bg-green-100 text-green-800';
            case 'PENDING':
                return 'bg-amber-100 text-amber-800';
            case 'REJECTED':
            case 'PREEMPTED':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-200 text-gray-700';
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-4">My Bookings</h1>

            {bookings.length === 0 ? (
                <p className="text-gray-600 bg-white p-6 rounded shadow">No bookings yet.</p>
            ) : (
                <div className="space-y-4">
                    {bookings.map((b) => {
                        const canCancel = b.status === 'PENDING' || b.status === 'APPROVED';
                        const needsAlternative = b.status === 'REJECTED' || b.status === 'PREEMPTED';

                        const alternatives = needsAlternative
                            ? MOCK_VENUES.filter(
                                (v) =>
                                    v.venue_id !== b.venue_id &&
                                    v.availability_status === 'AVAILABLE' &&
                                    v.capacity >= b.expected_attendees
                            )
                            : [];

                        return (
                            <div key={b.booking_id} className="bg-white p-5 rounded shadow border border-gray-100">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <h2 className="text-lg font-semibold">
                                            {b.event_name} — <span className="text-blue-700">{b.venue_name}</span>
                                        </h2>
                                        <p className="text-sm text-gray-600 mt-1">
                                            {b.start_ts.replace('T', ' ')} to {b.end_ts.replace('T', ' ')} • Priority {b.priority_level} • {b.expected_attendees} attendees
                                        </p>
                                        {b.remarks && (
                                            <p className="text-sm text-gray-700 mt-2">
                                                <span className="font-medium">Admin Remarks:</span> {b.remarks}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <span className={`px-2.5 py-1 rounded text-xs font-semibold ${getStatusBadge(b.status)}`}>
                                            {b.status}
                                        </span>

                                        {canCancel && (
                                            <button
                                                type="button"
                                                onClick={() => handleCancel(b.booking_id)}
                                                className="bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded font-medium"
                                            >
                                                Cancel Booking
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {needsAlternative && alternatives.length > 0 && (
                                    <div className="mt-4 pt-3 border-t border-amber-200 bg-amber-50 p-3 rounded">
                                        <p className="text-xs font-semibold text-amber-900 mb-2">
                                            This slot was {b.status.toLowerCase()}. Available alternative venues for the same time:
                                        </p>
                                        <div className="space-y-2">
                                            {alternatives.map((alt) => (
                                                <div key={alt.venue_id} className="flex items-center justify-between bg-white p-2 rounded border text-sm">
                                                    <span>
                                                        {alt.venue_name} (Cap: {alt.capacity}, {alt.location})
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOneClickRebook(b, alt)}
                                                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded"
                                                    >
                                                        One-Click Rebook
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}