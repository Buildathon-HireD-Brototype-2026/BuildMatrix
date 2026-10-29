import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";

import { Platform } from "react-native";
import { API_BASE_URL, isPrivateLanHost } from "../constants/config";
import { storage } from "../utils/storage";
import { refreshAccessToken } from "./token.service";

const REFRESH_TOKEN_KEY = "hired_refresh_token";

let getAccessToken: (() => string | null) | null = null;
let onTokenRefreshed: ((token: string) => void) | null = null;
let onAuthFailed: (() => Promise<void>) | null = null;

export const setAuthTokenGetter = (getter: () => string | null) => {
  getAccessToken = getter;
};

export const setTokenRefreshHandler = (handler: (token: string) => void) => {
  onTokenRefreshed = handler;
};

export const setAuthFailedHandler = (handler: () => Promise<void>) => {
  onAuthFailed = handler;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

// Attach current access token to every API request synchronously (no circular import deadlock)
api.interceptors.request.use(
  (config) => {
    // Sanitize baseURL to prevent 0.0.0.0 (non-routable destination)
    if (config.baseURL && config.baseURL.includes("0.0.0.0")) {
      config.baseURL = config.baseURL.replace("0.0.0.0", "localhost");
    }

    // On Web, ensure baseURL dynamically aligns with the active browser host to prevent stale LAN IP timeouts
    if (config.baseURL && Platform.OS === "web" && typeof window !== "undefined" && window.location?.hostname) {
      const hostname = window.location.hostname;
      if (hostname === "localhost" || hostname === "127.0.0.1") {
        const hostMatch = config.baseURL.match(/https?:\/\/([^:/]+)/i);
        const currentHost = hostMatch ? hostMatch[1] : "";
        if (currentHost && currentHost !== "localhost" && currentHost !== "127.0.0.1" && isPrivateLanHost(currentHost)) {
          config.baseURL = config.baseURL.replace(/https?:\/\/([^:/]+)/i, "http://localhost");
        }
      } else if (hostname && hostname !== "0.0.0.0") {
        const hostMatch = config.baseURL.match(/https?:\/\/([^:/]+)/i);
        const currentHost = hostMatch ? hostMatch[1] : "";
        if (currentHost && currentHost !== hostname && isPrivateLanHost(currentHost)) {
          config.baseURL = config.baseURL.replace(/https?:\/\/([^:/]+)/i, `http://${hostname}`);
        }
      }
    }

    console.log(`🌐 [Driver App API] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);

    if (getAccessToken) {
      const accessToken = getAccessToken();
      if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
    }

    return config;
  },
  (error) => {
    console.error("❌ [Driver App API] Request error:", error);
    return Promise.reject(error);
  },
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

    const requestUrl = originalRequest?.url || "";
    const isAuthEndpoint =
      requestUrl.includes("/driver/login") ||
      requestUrl.includes("/auth/driver/login") ||
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/driver/refresh") ||
      requestUrl.includes("/auth/refresh-token") ||
      requestUrl.includes("/driver/send-otp") ||
      requestUrl.includes("/driver/verify-otp") ||
      requestUrl.includes("/driver/register") ||
      requestUrl.includes("/driver/auth-settings") ||
      requestUrl.includes("/driver/check-phone") ||
      requestUrl.includes("/driver/forgot-password") ||
      requestUrl.includes("/driver/reset-password");

    // Only handle 401 for authenticated session requests (not login/register/auth endpoints)
    if (
      error.response?.status !== 401 ||
      originalRequest?._retry ||
      isAuthEndpoint
    ) {
      if (error.response?.status === 401 && originalRequest?._retry && !isAuthEndpoint) {
        if (onAuthFailed) {
          await onAuthFailed();
        }
      }

      if (error.response?.status === 429) {
        const resData = error.response.data as any;
        const serverMessage = resData?.error?.message || resData?.message;
        const cleanMessage =
          serverMessage && typeof serverMessage === 'string' && !serverMessage.includes('ThrottlerException')
            ? serverMessage
            : 'Too many requests. Please wait a moment before trying again.';

        error.message = cleanMessage;
        (error as any).isRateLimited = true;
        if (resData && typeof resData === 'object') {
          if (resData.error && typeof resData.error === 'object') {
            resData.error.message = cleanMessage;
          } else {
            resData.message = cleanMessage;
          }
        }
      }

      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const refreshToken =
        await storage.getItem(REFRESH_TOKEN_KEY);

      if (!refreshToken) {
        if (onAuthFailed) {
          await onAuthFailed();
        }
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
      if (onTokenRefreshed) {
        onTokenRefreshed(newAccessToken);
      }

      // Retry original request with new token
      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      refreshPromise = null;

      // Refresh failed → log the driver out
      if (onAuthFailed) {
        await onAuthFailed();
      }

      return Promise.reject(refreshError);
    }
  },
);