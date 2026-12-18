import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach JWT token (and guest session token if present)
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const guestToken = sessionStorage.getItem('meetspace_guest_token');
    if (guestToken && !config.headers['x-guest-token']) {
      config.headers['x-guest-token'] = guestToken;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Global response interceptor for auth token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response &&
      error.response.status === 401 &&
      !error.config?.url?.includes('/auth/login')
    ) {
      const msg = error.response?.data?.message || '';
      if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('authorized')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
