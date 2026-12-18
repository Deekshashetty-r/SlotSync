import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Plus,
  ListChecks,
  Bell,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export default function Navbar({ user, onLogout, unreadCount = 0 }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/venues', label: 'Venues', icon: Building2 },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/book', label: 'Book Venue', icon: Plus },
    { to: '/my-bookings', label: 'My Bookings', icon: ListChecks },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }]
      : []),
  ];

  const getLinkClass = (path) => {
    const isActive = location.pathname === path;
    return isActive
      ? 'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-white/[0.08] text-white border border-white/[0.08] transition-colors'
      : 'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent transition-colors';
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  const roleLabel =
    user?.role === 'FACULTY' ? 'Faculty' : user?.role === 'ADMIN' ? 'Admin' : 'Club Member';

  return (
    <header className="sticky top-0 z-50 bg-[#090b10]/80 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link
          to={user ? (user.role === 'ADMIN' ? '/admin' : '/venues') : '/login'}
          className="flex items-center gap-2.5 shrink-0 group"
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300 group-hover:bg-indigo-500/25 group-hover:border-indigo-400/50 transition-colors">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="17" rx="3" />
              <path d="M8 2v4M16 2v4M3 10h18" />
              <path d="m9 15 2 2 4-4" />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-base tracking-tight text-white">
              SlotSync
            </span>
            <span className="hidden sm:inline-block text-[11px] font-medium text-slate-400 bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
              SJEC
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        {user ? (
          <>
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = location.pathname === link.to;
                return (
                  <Link key={link.to} to={link.to} className={getLinkClass(link.to)}>
                    <Icon
                      className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-500'}`}
                    />
                    <span>{link.label}</span>
                    {link.badge > 0 && (
                      <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold bg-indigo-500 text-white tabular-nums">
                        {link.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* User & Sign out */}
            <div className="hidden md:flex items-center gap-3">
              <div className="flex items-center gap-2.5 pl-3 border-l border-white/[0.08]">
                <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-xs font-semibold text-slate-200">
                  {initials}
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-slate-100 truncate max-w-[130px]">
                    {user.name || 'User'}
                  </p>
                  <p className="text-[11px] text-slate-500">{roleLabel}</p>
                </div>
              </div>

              <button
                onClick={onLogout}
                title="Sign out"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>

            {/* Mobile toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link to="/login" className={getLinkClass('/login')}>
              Sign in
            </Link>
            <Link
              to="/register"
              className="px-3.5 py-1.5 rounded-lg text-sm font-medium bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs shadow-indigo-500/20 transition-colors"
            >
              Create account
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Drawer */}
      {user && mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#0e1118] px-4 py-3 space-y-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={`${getLinkClass(link.to)} w-full justify-between`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-slate-400" />
                  {link.label}
                </span>
                {link.badge > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[11px] font-semibold bg-indigo-500 text-white tabular-nums">
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}
          <div className="pt-2 mt-2 border-t border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-xs font-semibold text-slate-200">
                {initials}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-100">{user.name || 'User'}</p>
                <p className="text-[11px] text-slate-500">{roleLabel}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setMobileOpen(false);
                onLogout();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/20"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
