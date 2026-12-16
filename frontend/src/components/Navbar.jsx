import { Link } from 'react-router-dom';

export default function Navbar({ user, onLogout }) {
    return (
        <nav className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="font-bold text-lg">Campus Venue Booking</div>
            {user ? (
                <div className="flex flex-wrap items-center gap-4 text-sm">
                    <Link to="/venues" className="hover:underline">Venues</Link>
                    <Link to="/calendar" className="hover:underline">Calendar</Link>
                    <Link to="/book" className="hover:underline">Book Venue</Link>
                    <Link to="/my-bookings" className="hover:underline">My Bookings</Link>
                    <Link to="/notifications" className="hover:underline">Notifications</Link>
                    {user.role === 'ADMIN' && (
                        <Link
                            to="/admin"
                            className="bg-indigo-600 hover:bg-indigo-700 px-3 py-1 rounded font-medium"
                        >
                            Admin
                        </Link>
                    )}
                    <button
                        onClick={onLogout}
                        className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded"
                    >
                        Logout
                    </button>
                </div>
            ) : (
                <div className="flex gap-4 text-sm">
                    <Link to="/login" className="hover:underline">Login</Link>
                    <Link to="/register" className="hover:underline">Register</Link>
                </div>
            )}
        </nav>
    );
}