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

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-100 text-slate-900">
        <Navbar user={user} onLogout={handleLogout} />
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
            element={user ? <CalendarPage bookings={bookings} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/book"
            element={
              user ? (
                <BookingFormPage bookings={bookings} setBookings={setBookings} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/my-bookings"
            element={
              user ? (
                <MyBookingsPage bookings={bookings} setBookings={setBookings} />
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
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}