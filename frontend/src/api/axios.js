import axios from 'axios';

// لو VITE_API_URL مش متعرف (في التطوير)، نستخدم localhost
const backendOrigin = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: `${backendOrigin}/api`,
});

export const getFileUrl = (path) => {
  if (!path) return '';
  // لو الصورة رابط كامل (من نت)، رجعها زي ما هي
  if (path.startsWith('http')) return path;
  
  // تأكد إن المسار فيه سلاش في الأول
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  
  // بنجمع رابط الباك إند مع مسار الصورة
  return `${backendOrigin}${cleanPath}`;
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ahs_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;