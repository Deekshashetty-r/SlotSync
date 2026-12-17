import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

export default function NotificationsPage({
  notifications = [],
  setNotifications,
  onRefresh,
}) {
  const [filter, setFilter] = useState('ALL');
  const [error, setError] = useState('');

  useEffect(() => {
    onRefresh?.();
  }, [onRefresh]);

  const markAsRead = async (id) => {
    setError('');
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.notification_id === id ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const markAllRead = async () => {
    setError('');
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err.message);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const visible =
    filter === 'UNREAD' ? notifications.filter((n) => !n.is_read) : notifications;

  const formatTimestamp = (ts) => {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-400/25 tabular-nums">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Stay updated on booking approvals, rejections, and preemption alerts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#11141d] p-0.5">
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === 'ALL'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('UNREAD')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === 'UNREAD'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Unread
            </button>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-white/[0.08] bg-[#11141d] text-slate-200 hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Feed */}
      {visible.length === 0 ? (
        <div className="rounded-xl bg-[#11141d] border border-white/[0.08] p-12 text-center">
          <div className="w-10 h-10 rounded-full bg-white/[0.05] border border-white/[0.08] text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Bell className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-white">
            {filter === 'UNREAD' ? 'You are all caught up' : 'No notifications yet'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {filter === 'UNREAD'
              ? 'All notifications have been marked as read.'
              : 'Updates on your venue bookings will appear here.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#11141d] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
          {visible.map((n) => (
            <div
              key={n.notification_id}
              className={`px-5 py-4 flex items-start sm:items-center justify-between gap-4 transition-colors ${
                n.is_read ? 'bg-transparent' : 'bg-indigo-500/[0.05]'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                    n.is_read
                      ? 'bg-slate-700'
                      : 'bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.6)]'
                  }`}
                />
                <div>
                  <p
                    className={`text-sm ${
                      n.is_read
                        ? 'text-slate-400 font-normal'
                        : 'text-slate-100 font-medium'
                    }`}
                  >
                    {n.message}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {formatTimestamp(n.created_at)}
                  </p>
                </div>
              </div>

              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markAsRead(n.notification_id)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-400/25 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark read</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
