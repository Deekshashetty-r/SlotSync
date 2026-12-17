import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VenuesPage from './pages/VenuesPage';
import CalendarPage from './pages/CalendarPage';
import BookingFormPage from './pages/BookingFormPage';
import MyBookingsPage from './pages/MyBookingsPage';
import NotificationsPage from './pages/NotificationsPage';
import { MOCK_BOOKINGS, MOCK_NOTIFICATIONS } from './data/mockData';

export default function App() {
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState(MOCK_BOOKINGS);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);

  const handleLogout = () => {
    setUser(null);
  };

  const handleAddBooking = (newBooking) => {
    setBookings((prev) => [newBooking, ...prev]);
    setNotifications((prev) => [
      {
        notification_id: Date.now() + 1,
        message: `Booking request "${newBooking.event_name}" for ${newBooking.venue_name} submitted and is PENDING review.`,
        is_read: false,
        created_at: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
      ...prev,
    ]);
  };

  const handleCancelBooking = (bookingId) => {
    const target = bookings.find((b) => b.booking_id === bookingId);
    setBookings((prev) =>
      prev.map((b) =>
        b.booking_id === bookingId
          ? {
              ...b,
              status: 'CANCELLED',
              remarks: 'Cancelled by requester',
              admin_remarks: 'Cancelled by requester',
            }
          : b
      )
    );
    if (target) {
      setNotifications((prev) => [
        {
          notification_id: Date.now() + 2,
          message: `You cancelled "${target.event_name}" at ${target.venue_name}.`,
          is_read: false,
          created_at: new Date().toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
        ...prev,
      ]);
    }
  };

  const handleMarkRead = (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.notification_id === notificationId ? { ...n, is_read: true } : n
      )
    );
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-app-ambient text-slate-100 flex flex-col">
        <Navbar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage onLogin={setUser} />} />
            <Route path="/register" element={<RegisterPage onLogin={setUser} />} />
            <Route
              path="/venues"
              element={user ? <VenuesPage /> : <Navigate to="/login" replace />}
            />
            <Route
              path="/calendar"
              element={
                user ? (
                  <CalendarPage bookings={bookings} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/book"
              element={
                user ? (
                  <BookingFormPage
                    bookings={bookings}
                    onAddBooking={handleAddBooking}
                  />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/my-bookings"
              element={
                user ? (
                  <MyBookingsPage
                    bookings={bookings}
                    onCancel={handleCancelBooking}
                  />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/notifications"
              element={
                user ? (
                  <NotificationsPage
                    notifications={notifications}
                    onMarkRead={handleMarkRead}
                    onMarkAllRead={handleMarkAllRead}
                  />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
