import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function NotificationsPage({ notifications, setNotifications, onRefresh }) {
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

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {notifications.some((n) => !n.is_read) && (
          <button
            type="button"
            onClick={markAllRead}
            className="text-sm text-blue-600 hover:underline font-medium"
          >
            Mark all as read
          </button>
        )}
      </div>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      {notifications.length === 0 ? (
        <p className="text-gray-600 bg-white p-6 rounded shadow">No notifications yet.</p>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.notification_id}
              className={`p-4 rounded shadow flex items-center justify-between gap-4 ${
                n.is_read
                  ? 'bg-white text-gray-600'
                  : 'bg-blue-50 border-l-4 border-blue-600 text-slate-900'
              }`}
            >
              <div>
                <p className="text-sm font-medium">{n.message}</p>
                <span className="text-xs text-gray-500">
                  {new Date(n.created_at).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Asia/Kolkata',
                  })}
                </span>
              </div>

              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markAsRead(n.notification_id)}
                  className="text-xs bg-white border border-gray-300 hover:bg-gray-100 px-2.5 py-1 rounded shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
