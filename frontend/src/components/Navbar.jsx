import { Link, useLocation } from 'react-router-dom';

export default function Navbar({ user, onLogout }) {
    const location = useLocation();

    const navLinks = [
        { to: '/venues', label: 'Venues' },
        { to: '/calendar', label: 'Calendar' },
        { to: '/book', label: 'Book Venue' },
        { to: '/my-bookings', label: 'My Bookings' },
        { to: '/notifications', label: 'Notifications' },
    ];

    const getLinkClass = (path) => {
        const isActive = location.pathname === path;
        return isActive
            ? 'px-3 py-1.5 rounded-full text-sm font-medium bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 transition-all'
            : 'px-3 py-1.5 rounded-full text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-all';
    };

    return (
        <nav className="sticky top-0 z-50 backdrop-blur-md bg-slate-900/90 border-b border-white/10 shadow-lg px-6 py-3">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
                {/* Brand Logo */}
                <Link to={user ? '/venues' : '/login'} className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-500/30">
                        S
                    </div>
                    <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white to-indigo-200 bg-clip-text text-transparent">
                        SlotSync
                    </span>
                </Link>

                {/* Navigation Links */}
                {user ? (
                    <div className="flex flex-wrap items-center gap-2">
                        {navLinks.map((link) => (
                            <Link key={link.to} to={link.to} className={getLinkClass(link.to)}>
                                {link.label}
                            </Link>
                        ))}

                        <button
                            onClick={onLogout}
                            className="ml-2 px-4 py-1.5 rounded-full text-sm font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500 hover:text-white transition-all"
                        >
                            Logout
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2">
                        <Link to="/login" className={getLinkClass('/login')}>
                            Login
                        </Link>
                        <Link
                            to="/register"
                            className="px-4 py-1.5 rounded-full text-sm font-medium bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-md shadow-indigo-500/25 transition-all"
                        >
                            Register
                        </Link>
                    </div>
                )}
            </div>
        </nav>
    );
}