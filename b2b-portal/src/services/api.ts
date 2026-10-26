import axios from 'axios';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from './storage';

let inMemoryToken: string | null = null;

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export function getAccessToken(): string | null {
  return inMemoryToken || storage.get<string>(STORAGE_KEYS.AUTH_TOKEN) || storage.cookies.get(STORAGE_KEYS.AUTH_TOKEN);
}

export function setAccessToken(token?: string) {
  inMemoryToken = token || null;
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    storage.set(STORAGE_KEYS.AUTH_TOKEN, token);
    storage.cookies.set(STORAGE_KEYS.AUTH_TOKEN, token);
  } else {
    delete api.defaults.headers.common.Authorization;
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
  }
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

export function handleB2bUnauthorized(): void {
  inMemoryToken = null;
  delete api.defaults.headers.common.Authorization;
  storage.remove(STORAGE_KEYS.AUTH_TOKEN);
  storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
  storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
  storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
  storage.remove(STORAGE_KEYS.AUTH_USER);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hired:unauthorized'));
    const path = window.location.pathname;
    if (!path.includes('/login') && !path.includes('/forgot-password') && !path.includes('/reset-password')) {
      const returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?redirect=${returnUrl}`;
    }
  }
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (!originalRequest) {
      return Promise.reject(error);
    }

    const requestUrl = (originalRequest.url || '').toString();
    const isAuthEndpoint =
      requestUrl.includes('/company/login') ||
      requestUrl.includes('/company/refresh') ||
      requestUrl.includes('/company/logout') ||
      requestUrl.includes('/company/forgot-password') ||
      requestUrl.includes('/company/reset-password');

    // Only intercept 401 for authenticated session requests
    if (error.response?.status === 401 && !isAuthEndpoint) {
      if (originalRequest._retry) {
        handleB2bUnauthorized();
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }

      const storedRefreshToken =
        storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) ||
        storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN);

      if (!storedRefreshToken) {
        handleB2bUnauthorized();
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const baseURL = originalRequest.baseURL || api.defaults.baseURL || '/api/v1';
        const refreshResponse = await axios.post(
          `${baseURL.replace(/\/+$/, '')}/company/refresh`,
          { refreshToken: storedRefreshToken },
          { withCredentials: true, headers: { 'Content-Type': 'application/json' } }
        );

        const data = refreshResponse.data;
        const session = data && typeof data === 'object' && 'data' in data ? data.data : data;
        const newAccessToken = session?.accessToken;

        if (!newAccessToken) {
          throw new Error('No access token returned from refresh');
        }

        setAccessToken(newAccessToken);

        if (session.refreshToken) {
          storage.set(STORAGE_KEYS.REFRESH_TOKEN, session.refreshToken);
          storage.cookies.set(STORAGE_KEYS.REFRESH_TOKEN, session.refreshToken);
        }

        if (session.user) {
          storage.set(STORAGE_KEYS.AUTH_USER, session.user);
        }

        processQueue(null, newAccessToken);
        isRefreshing = false;

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        isRefreshing = false;
        handleB2bUnauthorized();
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }
    }

    if (error.response?.status === 429) {
      const serverMessage = error.response.data?.error?.message || error.response.data?.message;
      const cleanMessage =
        serverMessage && typeof serverMessage === 'string' && !serverMessage.includes('ThrottlerException')
          ? serverMessage
          : 'Too many requests. Please wait a moment before trying again.';
      error.message = cleanMessage;
      error.isRateLimited = true;
    }

    return Promise.reject(error);
  }
);

export const apiClient = api;
