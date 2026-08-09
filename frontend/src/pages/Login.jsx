import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, error } = useAuth();
  const { storeName } = useStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const ok = await login(username, password);
    setLoading(false);
    if (ok) navigate('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-panel border border-panel2 rounded-2xl p-8"
      >
        <h1 className="font-display font-800 text-2xl text-cream mb-1">{storeName}</h1>
        <p className="text-muted text-sm mb-6">دخول الموظفين</p>

        <label className="block text-sm text-muted mb-1">اسم المستخدم</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full bg-deep border border-panel2 rounded-xl px-4 py-2.5 text-cream mb-4 focus:border-teal outline-none"
          required
        />

        <label className="block text-sm text-muted mb-1">الباسورد</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-deep border border-panel2 rounded-xl px-4 py-2.5 text-cream mb-4 focus:border-teal outline-none"
          required
        />

        {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-gold text-deep font-display font-700 py-2.5 rounded-xl hover:bg-gold/90 transition-colors disabled:opacity-60"
        >
          {loading ? 'جاري الدخول...' : 'دخول'}
        </button>
      </form>
    </div>
  );
}
