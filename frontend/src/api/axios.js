import axios from 'axios';

// In production (Vercel) we talk to the Railway backend directly via VITE_API_URL.
// In local dev, we fall back to the Vite proxy ('/api' -> http://localhost:5000).
const backendOrigin = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: `${backendOrigin}/api`,
});

// Helper to build a full URL for images/files served from the backend
// (e.g. product photos, store/owner photos) since they're stored as
// relative paths like "/uploads/xxx.jpg".
export const getFileUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${backendOrigin}${path}`;
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ahs_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
