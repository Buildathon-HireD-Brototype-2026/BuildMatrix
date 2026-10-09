import { create } from "zustand";

import { loginDriver } from "../services/auth.service";
import {
  setAuthTokenGetter,
  setTokenRefreshHandler,
  setAuthFailedHandler,
} from "../services/api";
import { storage } from "../utils/storage";
import type {
  DriverUser,
  LoginRequest,
} from "../types/auth";

const REFRESH_TOKEN_KEY = "hired_refresh_token";
const USER_KEY = "hired_driver_user";

interface AuthState {
  user: DriverUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
  setAccessToken: (accessToken: string) => void;
  updateUser: (updatedFields: Partial<DriverUser>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (credentials) => {
    set({ isLoading: true });

    try {
      const response = await loginDriver(credentials);

      const {
        accessToken,
        refreshToken,
        user,
      } = response.data;

      // Short-lived token → memory/state
      set({
        accessToken,
        user,
        isAuthenticated: true,
        isLoading: false,
      });

      // Long-lived token → secure storage
      await storage.setItem(
        REFRESH_TOKEN_KEY,
        refreshToken,
      );

      // User can persist for hydration
      await storage.setItem(
        USER_KEY,
        JSON.stringify(user),
      );
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    await storage.removeItem(REFRESH_TOKEN_KEY);
    await storage.removeItem(USER_KEY);

    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
    });
  },

  hydrate: async () => {
    set({ isLoading: true });

    try {
      const refreshToken =
        await storage.getItem(REFRESH_TOKEN_KEY);

      const userJson =
        await storage.getItem(USER_KEY);

      const user = userJson
        ? (JSON.parse(userJson) as DriverUser)
        : null;

      if (refreshToken && user) {
        set({
          accessToken: null,
          user,
          isAuthenticated: true,
          isLoading: false,
        });
      } else {
        set({
          accessToken: null,
          user: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    } catch {
      set({
        accessToken: null,
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  setAccessToken: (accessToken) => {
    set({
      accessToken,
      isAuthenticated: true,
    });
  },

  updateUser: async (updatedFields) => {
    set((state) => {
      if (!state.user) return state;
      const newUser = { ...state.user, ...updatedFields };
      storage.setItem(USER_KEY, JSON.stringify(newUser)).catch(() => {});
      return { user: newUser };
    });
  },
}));

// Wire up API interceptor callbacks without dynamic import deadlocks
setAuthTokenGetter(() => useAuthStore.getState().accessToken);
setTokenRefreshHandler((token) => useAuthStore.getState().setAccessToken(token));
setAuthFailedHandler(async () => {
  await useAuthStore.getState().logout();
});