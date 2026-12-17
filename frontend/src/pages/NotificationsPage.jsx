export default function NotificationsPage({ notifications = [], onMarkRead, onMarkAllRead }) {
    return (
        <div className="max-w-4xl mx-auto p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Notifications</h1>
                    <p className="text-slate-600 text-sm mt-1">Stay updated on booking approvals, rejections, and alerts.</p>
                </div>

                <button
                    onClick={onMarkAllRead}
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                >
                    Mark all as read
                </button>
            </div>

            <div className="space-y-3">
                {notifications.map((n) => (
                    <div
                        key={n.notification_id}
                        className={`rounded-2xl border p-5 flex items-center justify-between gap-4 transition-all duration-200 ${n.is_read
                                ? 'bg-white/70 border-slate-200/80 text-slate-500'
                                : 'bg-white border-indigo-200 border-l-4 border-l-indigo-600 shadow-sm hover:shadow-md'
                            }`}
                    >
                        <div>
                            <p className={`text-sm ${n.is_read ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>
                                {n.message}
                            </p>
                            <p className="text-xs text-slate-400 mt-1">{n.created_at}</p>
                        </div>

                        {!n.is_read && (
                            <button
                                onClick={() => onMarkRead && onMarkRead(n.notification_id)}
                                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white transition-all"
                            >
                                Mark Read
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}