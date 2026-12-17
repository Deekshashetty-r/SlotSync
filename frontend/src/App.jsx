import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VenuesPage from './pages/VenuesPage';
import CalendarPage from './pages/CalendarPage';
import BookingFormPage from './pages/BookingFormPage';
import MyBookingsPage from './pages/MyBookingsPage';
import NotificationsPage from './pages/NotificationsPage';
import AdminLayout from './pages/admin/AdminLayout';
import { api } from './services/api';

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(() => !localStorage.getItem('token'));
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const refreshData = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const [bookingsRes, notificationsRes] = await Promise.all([
        api.getBookings(false),
        api.getNotifications(),
      ]);
      setBookings(bookingsRes.bookings || []);
      setNotifications(notificationsRes.notifications || []);
    } catch (err) {
      console.error('Failed to load user data:', err);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    let cancelled = false;
    api
      .getMe()
      .then((data) => {
        if (!cancelled && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        localStorage.removeItem('token');
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([api.getBookings(false), api.getNotifications()])
      .then(([bookingsRes, notificationsRes]) => {
        if (cancelled) return;
        setBookings(bookingsRes.bookings || []);
        setNotifications(notificationsRes.notifications || []);
      })
      .catch((err) => {
        console.error('Failed to load user data:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setBookings([]);
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-app-ambient text-slate-300 flex items-center justify-center text-sm">
        Restoring session...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-app-ambient text-slate-100 flex flex-col">
        <Navbar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
        <main className="flex-1">
          <Routes>
            <Route
              path="/"
              element={
                <Navigate
                  to={user ? (user.role === 'ADMIN' ? '/admin' : '/venues') : '/login'}
                  replace
                />
              }
            />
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
                  <BookingFormPage bookings={bookings} onBookingCreated={refreshData} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/my-bookings"
              element={
                user ? (
                  <MyBookingsPage user={user} onRefresh={refreshData} />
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
                    setNotifications={setNotifications}
                    onRefresh={refreshData}
                  />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/admin"
              element={
                user?.role === 'ADMIN' ? (
                  <div className="text-slate-900">
                    <AdminLayout />
                  </div>
                ) : user ? (
                  <Navigate to="/venues" replace />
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
