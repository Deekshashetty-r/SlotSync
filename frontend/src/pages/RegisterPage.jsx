import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

export default function RegisterPage({ onLogin }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('CLUB_MEMBER');
    const [deptId, setDeptId] = useState('1');
    const navigate = useNavigate();

    const handleSubmit = (e) => {
        e.preventDefault();
        // Placeholder registration until Member B's /api/auth/register endpoint is ready
        onLogin({ name, email, role, dept_id: Number(deptId) });
        navigate('/venues');
    };

    return (
        <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded shadow">
            <h1 className="text-2xl font-bold mb-4">Create Account</h1>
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
                        placeholder="diya@college.edu"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium mb-1">Password</label>
                    <input
                        type="password"
                        required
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
                        className="w-full border rounded px-3 py-2 bg-white"
                    >
                        <option value="1">CSBS Department</option>
                        <option value="2">Coding Club</option>
                        <option value="3">Cultural Committee</option>
                    </select>
                </div>
                <button
                    type="submit"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded font-medium"
                >
                    Register
                </button>
            </form>
            <p className="text-sm text-center mt-4 text-gray-600">
                Already have an account? <Link to="/login" className="text-blue-600 hover:underline">Sign In</Link>
            </p>
        </div>
    );
}