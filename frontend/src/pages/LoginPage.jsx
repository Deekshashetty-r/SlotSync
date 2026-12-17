import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin({
      name: email.split('@')[0] || 'User',
      email,
      role: 'CLUB_MEMBER',
      dept_id: 1,
    });
    navigate('/venues');
  };

  const handleDemoLogin = () => {
    onLogin({
      name: 'Diya Sharma',
      email: 'diya@college.edu',
      role: 'CLUB_MEMBER',
      dept_id: 1,
    });
    navigate('/venues');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-subtle-grid flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px]">
        <div className="rounded-2xl bg-[#11141d]/95 backdrop-blur-md border border-white/[0.08] ring-1 ring-inset ring-white/[0.03] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] p-7 sm:p-8">
          {/* Header */}
          <div className="mb-7">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-400/20 text-[11px] font-semibold uppercase tracking-wider text-indigo-300 mb-4">
              Campus Venue Portal
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
              Sign in to SlotSync
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              Check room availability, manage requests, and avoid slot conflicts.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                College Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0b0d13] pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                  placeholder="diya@college.edu"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0b0d13] pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-0.5 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold rounded-xl shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
            >
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.08]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-[#11141d] px-2.5 text-slate-500 font-medium">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="w-full py-2.5 px-4 rounded-xl border border-white/[0.09] bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            Continue with Demo Account
          </button>

          <p className="text-sm text-center text-slate-400 mt-6">
            New to SlotSync?{' '}
            <Link to="/register" className="text-indigo-400 font-medium hover:text-indigo-300">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
