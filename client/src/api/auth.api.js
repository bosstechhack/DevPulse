import api from './axios.js';

// Each call resolves to the `data` part of the API's { success, message, data } response.
export const authApi = {
  register: (details) => api.post('/auth/register', details).then((res) => res.data.data),
  login: (credentials) => api.post('/auth/login', credentials).then((res) => res.data.data),
  me: () => api.get('/auth/me').then((res) => res.data.data),
};
