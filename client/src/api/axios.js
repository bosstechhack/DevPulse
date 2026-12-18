import axios from 'axios';

const TOKEN_KEY = 'devpulse_token';

// The JWT lives in localStorage for this MVP. Trade-off: any script running on the page
// (for example via an XSS bug) could read it; an httpOnly cookie would avoid that.
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// One error shape for every failed request: { message, status, fieldErrors }.
export class ApiError extends Error {
  constructor(message, status = 0, fieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function toApiError(error) {
  if (!error.response) {
    return new ApiError('Cannot reach the server. Check that the API is running and try again.');
  }
  const { status, data } = error.response;
  // The API returns { success: false, message, errors?: [{ field, message }] }.
  const fieldErrors = Object.fromEntries(
    (data?.errors ?? []).map(({ field, message }) => [field, message]),
  );
  return new ApiError(data?.message ?? 'Something went wrong. Please try again.', status, fieldErrors);
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthContext registers a handler so an expired or invalid token logs the user out.
let handleUnauthorized = () => {};
export function onUnauthorized(handler) {
  handleUnauthorized = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A request cancelled by the page (e.g. on unmount) is not an API failure.
    if (axios.isCancel(error)) return Promise.reject(error);
    // Only a request that carried a token means "your session is no longer valid";
    // a 401 from the login form just means wrong credentials.
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      tokenStorage.clear();
      handleUnauthorized();
    }
    return Promise.reject(toApiError(error));
  },
);

export default api;
