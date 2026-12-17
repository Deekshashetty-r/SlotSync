export default function MyBookingsPage({ bookings = [], onCancel }) {
    const getBadgeStyle = (status) => {
        if (status === 'APPROVED') {
            return {
                pill: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200',
                dot: 'w-1.5 h-1.5 rounded-full bg-emerald-500',
            };
        }
        if (status === 'PENDING') {
            return {
                pill: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200',
                dot: 'w-1.5 h-1.5 rounded-full bg-amber-500',
            };
        }
        return {
            pill: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200',
            dot: 'w-1.5 h-1.5 rounded-full bg-rose-500',
        };
    };

    return (
        <div className="max-w-5xl mx-auto p-6">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">My Bookings</h1>
                <p className="text-slate-600 text-sm mt-1">Track your venue requests, approval statuses, and admin remarks.</p>
            </div>

            <div className="space-y-4">
                {bookings.map((b) => {
                    const badge = getBadgeStyle(b.status);
                    return (
                        <div
                            key={b.booking_id}
                            className="rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 p-6 flex flex-wrap items-center justify-between gap-4"
                        >
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    {b.event_name} — <span className="text-indigo-600">{b.venue_name}</span>
                                </h2>
                                <p className="text-sm text-slate-600 mt-1">
                                    {b.start_ts} to {b.end_ts} • Priority {b.priority} • {b.expected_attendees} attendees
                                </p>
                                <p className="text-sm text-slate-500 mt-1.5">
                                    <span className="font-semibold text-slate-700">Admin Remarks:</span> {b.admin_remarks}
                                </p>
                            </div>

                            <div className="flex items-center gap-3">
                                <span className={badge.pill}>
                                    <span className={badge.dot} />
                                    {b.status}
                                </span>

                                {b.status !== 'CANCELLED' && b.status !== 'REJECTED' && (
                                    <button
                                        onClick={() => onCancel && onCancel(b.booking_id)}
                                        className="px-4 py-1.5 rounded-xl text-sm font-medium bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-600 hover:text-white transition-all"
                                    >
                                        Cancel Booking
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}