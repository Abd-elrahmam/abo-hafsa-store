import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        <div className="relative mb-4">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-deep border border-panel2 rounded-xl pr-4 pl-12 py-2.5 text-cream focus:border-teal outline-none"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'إخفاء الباسورد' : 'إظهار الباسورد'}
            title={showPassword ? 'إخفاء الباسورد' : 'إظهار الباسورد'}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted hover:text-cream transition-colors"
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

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