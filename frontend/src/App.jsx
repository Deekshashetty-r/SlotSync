import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import VenuesPage from './pages/VenuesPage';
import CalendarPage from './pages/CalendarPage';
import BookingFormPage from './pages/BookingFormPage';
import { MOCK_BOOKINGS, MOCK_NOTIFICATIONS } from './data/mockData';

function ProtectedRoute({ user, children }) {
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState(MOCK_BOOKINGS);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-100">
        <Navbar user={user} onLogout={() => setUser(null)} />
        <Routes>
          <Route path="/login" element={<LoginPage onLogin={setUser} />} />
          <Route
            path="/register"
            element={<div className="max-w-md mx-auto mt-10 p-6 bg-white rounded shadow">Register Page (Add form fields matching app_user: name, email, password, role, dept_id)</div>}
          />
          <Route
            path="/venues"
            element={
              <ProtectedRoute user={user}>
                <VenuesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/calendar"
            element={
              <ProtectedRoute user={user}>
                <CalendarPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/book"
            element={
              <ProtectedRoute user={user}>
                <BookingFormPage bookings={bookings} setBookings={setBookings} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute user={user}>
                <div className="max-w-4xl mx-auto p-6 space-y-3">
                  <h1 className="text-2xl font-bold mb-2">My Bookings</h1>
                  {bookings.map((b) => (
                    <div key={b.booking_id} className="bg-white p-4 rounded shadow flex justify-between items-center">
                      <div>
                        <div className="font-semibold">{b.event_name} — {b.venue_name}</div>
                        <div className="text-xs text-gray-600">{b.start_ts} to {b.end_ts} | Remarks: {b.remarks}</div>
                      </div>
                      <span className="text-xs font-bold px-2 py-1 rounded bg-slate-200">{b.status}</span>
                    </div>
                  ))}
                </div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute user={user}>
                <div className="max-w-3xl mx-auto p-6 space-y-3">
                  <h1 className="text-2xl font-bold mb-2">Notifications</h1>
                  {notifications.map((n) => (
                    <div key={n.notification_id} className="bg-white p-4 rounded shadow flex justify-between items-center">
                      <span className="text-sm">{n.message}</span>
                      <button
                        onClick={() =>
                          setNotifications(
                            notifications.map((item) =>
                              item.notification_id === n.notification_id ? { ...item, is_read: true } : item
                            )
                          )
                        }
                        className="text-xs bg-blue-600 text-white px-2 py-1 rounded"
                      >
                        {n.is_read ? 'Read' : 'Mark Read'}
                      </button>
                    </div>
                  ))}
                </div>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to={user ? '/venues' : '/login'} replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}