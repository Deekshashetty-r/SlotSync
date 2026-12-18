import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

export default function RegisterPage({ onLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('CLUB_MEMBER');
  const [deptId, setDeptId] = useState('');
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    api
      .getDepartments()
      .then((res) => {
        if (cancelled) return;
        const list = (res.departments || []).filter((d) => d.type !== 'ADMINISTRATION');
        setDepartments(list);
        if (list.length > 0) {
          setDeptId(String(list[0].dept_id));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load departments.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        dept_id: Number(deptId),
      });
      localStorage.setItem('token', data.token);
      onLogin(data.user);
      navigate('/venues');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-subtle-grid flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px]">
        <div className="rounded-2xl bg-[#11141d]/95 backdrop-blur-md border border-white/[0.08] ring-1 ring-inset ring-white/[0.03] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] p-7 sm:p-8">
          {/* Header */}
          <div className="mb-7">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-400/20 text-[11px] font-semibold uppercase tracking-wider text-indigo-300 mb-4">
              SJEC Member Registration
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
              Create your account
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              Register as a student club coordinator or department faculty member.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0b0d13] pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                  placeholder="Diya Sharma"
                />
              </div>
            </div>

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
                  placeholder="diya@sjec.ac.in"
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
                  minLength={6}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                >
                  <option value="CLUB_MEMBER">Club Member</option>
                  <option value="FACULTY">Faculty</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Department / Club
                </label>
                <select
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0b0d13] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400/80 focus:ring-3 focus:ring-indigo-500/15 transition-all"
                >
                  {departments.map((d) => (
                    <option key={d.dept_id} value={d.dept_id}>
                      {d.name} ({d.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !deptId}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
            >
              <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-sm text-center text-slate-400 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-indigo-400 font-medium hover:text-indigo-300">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
