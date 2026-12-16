import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';

export default function RegisterPage({ onLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded shadow">
      <h1 className="text-2xl font-bold mb-4">Create Account</h1>
      {error && (
        <p className="text-red-600 mb-4 text-sm" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border rounded px-3 py-2"
            placeholder="Diya"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">College Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded px-3 py-2"
            placeholder="diya@sjec.ac.in"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded px-3 py-2"
            placeholder="••••••••"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white"
          >
            <option value="CLUB_MEMBER">CLUB_MEMBER (Student Club)</option>
            <option value="FACULTY">FACULTY (Department Staff)</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Department / Club</label>
          <select
            value={deptId}
            onChange={(e) => setDeptId(e.target.value)}
            required
            className="w-full border rounded px-3 py-2 bg-white"
          >
            {departments.map((d) => (
              <option key={d.dept_id} value={d.dept_id}>
                {d.name} ({d.type})
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={loading || !deptId}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded font-medium disabled:opacity-50"
        >
          {loading ? 'Creating Account...' : 'Register'}
        </button>
      </form>
      <p className="text-sm text-center mt-4 text-gray-600">
        Already have an account?{' '}
        <Link to="/login" className="text-blue-600 hover:underline">
          Sign In
        </Link>
      </p>
    </div>
  );
}
