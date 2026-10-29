import { create } from 'zustand';
import { AdminUser, AuthResponse } from './types';

export interface AuthState {
  user: AdminUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setSession: (response: AuthResponse) => void;
  setUser: (user: AdminUser | null | ((prev: AdminUser | null) => AdminUser | null)) => void;
  setAccessToken: (token: string | null) => void;
  clearSession: () => void;
  setIsLoading: (isLoading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true,

  setSession: (response: AuthResponse) => {
    set({
      user: response.user,
      accessToken: response.accessToken,
      isAuthenticated: Boolean(response.user && response.accessToken),
      isLoading: false,
    });
  },

  setUser: (userOrUpdater) =>
    set((state) => {
      const user = typeof userOrUpdater === 'function' ? userOrUpdater(state.user) : userOrUpdater;
      return {
        user,
        isAuthenticated: Boolean(user && state.accessToken),
      };
    }),

  setAccessToken: (token: string | null) =>
    set((state) => ({
      accessToken: token,
      isAuthenticated: Boolean(state.user && token),
    })),

  clearSession: () =>
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
    }),

  setIsLoading: (isLoading: boolean) => set({ isLoading }),
}));
