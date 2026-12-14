import { create } from 'zustand';
import type { CompanyUser, Session } from './types';

export interface B2bAuthState {
  user: CompanyUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setSession: (session: Session) => void;
  setUser: (user: CompanyUser | null | ((prev: CompanyUser | null) => CompanyUser | null)) => void;
  setAccessToken: (token: string | null) => void;
  clearSession: () => void;
  setIsLoading: (isLoading: boolean) => void;
}

export const useB2bAuthStore = create<B2bAuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true,

  setSession: (session: Session) => {
    set({
      user: session.user,
      accessToken: session.accessToken,
      isAuthenticated: Boolean(session.user && session.accessToken),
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
