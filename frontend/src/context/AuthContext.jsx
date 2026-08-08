import { createContext, useContext, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('ahs_user');
    return stored ? JSON.parse(stored) : null;
  });
  const [error, setError] = useState('');

  const login = async (username, password) => {
    setError('');
    try {
      const { data } = await api.post('/auth/login', { username, password });
      localStorage.setItem('ahs_token', data.token);
      localStorage.setItem('ahs_user', JSON.stringify(data.user));
      setUser(data.user);
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'حصل خطأ في تسجيل الدخول');
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem('ahs_token');
    localStorage.removeItem('ahs_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
