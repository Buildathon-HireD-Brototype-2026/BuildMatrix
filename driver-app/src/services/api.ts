import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";

import { API_BASE_URL } from "../constants/config";
import { storage } from "../utils/storage";
import { refreshAccessToken } from "./token.service";

const REFRESH_TOKEN_KEY = "hired_refresh_token";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
});

// Attach current access token to every API request
api.interceptors.request.use(
  async (config) => {
    const { useAuthStore } =
      await import("../store/auth.store");

    const accessToken =
      useAuthStore.getState().accessToken;

    if (accessToken) {
      config.headers.Authorization =
        `Bearer ${accessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Prevent multiple refresh requests at the same time
let refreshPromise: Promise<string> | null = null;

// Handle expired access tokens
api.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest =
      error.config as InternalAxiosRequestConfig & {
        _retry?: boolean;
      };

    // Only handle 401 once for each request
    if (
      error.response?.status !== 401 ||
      originalRequest?._retry
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const refreshToken =
        await storage.getItem(REFRESH_TOKEN_KEY);

      if (!refreshToken) {
        return Promise.reject(error);
      }

      // If another request is already refreshing,
      // wait for the same refresh request.
      if (!refreshPromise) {
        refreshPromise =
          refreshAccessToken(refreshToken);
      }

      const newAccessToken =
        await refreshPromise;

      refreshPromise = null;

      // Update access token in Zustand
      const { useAuthStore } =
        await import("../store/auth.store");

      useAuthStore
        .getState()
        .setAccessToken(newAccessToken);

      // Retry original request with new token
      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      refreshPromise = null;

      // Refresh failed → log the driver out
      const { useAuthStore } =
        await import("../store/auth.store");

      await useAuthStore.getState().logout();

      return Promise.reject(refreshError);
    }
  },
);