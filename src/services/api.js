import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const TOKEN_KEY = 'finsight_access_token';

let memoryAccessToken = null;

export function getAccessToken() {
  if (memoryAccessToken) return memoryAccessToken;
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(TOKEN_KEY);
      if (stored && stored !== 'undefined' && stored !== 'null') {
        memoryAccessToken = stored;
        return stored;
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

export function setAccessToken(token) {
  if (!token || typeof token !== 'string') return;
  memoryAccessToken = token;
  api.defaults.headers.common.Authorization = `Bearer ${token}`;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // ignore storage errors
    }
  }
}

export function clearAccessToken() {
  memoryAccessToken = null;
  delete api.defaults.headers.common.Authorization;
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

function attachBearerHeader(headers, token) {
  if (!headers || !token) return;
  if (typeof headers.set === 'function') {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    headers.Authorization = `Bearer ${token}`;
  }
}

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers || {};
    attachBearerHeader(config.headers, token);
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const tokenSent =
      original?.headers?.get?.('Authorization') ||
      original?.headers?.Authorization ||
      original?.headers?.authorization;

    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/register') &&
      !original.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_URL}/auth/refresh`, {}, { withCredentials: true })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const res = await refreshPromise;
        const newToken = res.data?.data?.accessToken;
        if (newToken) {
          setAccessToken(newToken);
          original.headers = original.headers || {};
          attachBearerHeader(original.headers, newToken);
          return api(original);
        }
      } catch {
        // Only clear session if the current token wasn't already replaced by a newer login/signup
        const currentToken = getAccessToken();
        if (!tokenSent || !currentToken || tokenSent === `Bearer ${currentToken}`) {
          clearAccessToken();
          if (
            typeof window !== 'undefined' &&
            !window.location.pathname.startsWith('/login') &&
            !window.location.pathname.startsWith('/register')
          ) {
            window.location.href = '/login';
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

export function getApiError(err, fallback = 'Something went wrong') {
  return err?.response?.data?.error?.message || err?.message || fallback;
}

export default api;
