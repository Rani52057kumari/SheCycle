import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD
    ? 'https://shecycle-backend.onrender.com/api'
    : 'http://localhost:5000/api'),
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use((response) => response, (error) => {
  const message = error.response?.data?.message || (error.code === 'ERR_NETWORK' ? 'Cannot reach the SheCycle API. Check that the server is running.' : 'Something went wrong. Please try again.');
  return Promise.reject(Object.assign(error, { userMessage: message }));
});

export default api;
