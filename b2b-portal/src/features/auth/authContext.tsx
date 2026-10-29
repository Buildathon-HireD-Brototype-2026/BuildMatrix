import React, { createContext, useEffect, ReactNode, useCallback, useRef } from 'react';
import type { Credentials, Session, AuthContextType } from './types';
import { authApi } from './services/authApi';
import { setAccessToken } from '../../services/api';
import { storage, STORAGE_KEYS } from '../../services/storage';
import { useB2bAuthStore } from './authStore';

export const AuthContext = createContext<AuthContextType | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const user = useB2bAuthStore((state) => state.user);
  const token = useB2bAuthStore((state) => state.accessToken);
  const isAuthenticated = useB2bAuthStore((state) => state.isAuthenticated);
  const isLoading = useB2bAuthStore((state) => state.isLoading);

  const clearSession = useCallback(() => {
    useB2bAuthStore.getState().clearSession();
    setAccessToken();
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.remove(STORAGE_KEYS.AUTH_USER);
  }, []);

  const setSession = useCallback((sessionData: Session) => {
    useB2bAuthStore.getState().setSession(sessionData);
    setAccessToken(sessionData.accessToken);
    // Eliminate tokens from localStorage and client document.cookie
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
    if (sessionData.user) {
      storage.set(STORAGE_KEYS.AUTH_USER, sessionData.user);
    }
  }, []);

  const initializingRef = useRef(false);

  // Sync session state on window unauthorized broadcast
  useEffect(() => {
    const handleUnauthorizedEvent = () => {
      clearSession();
    };

    window.addEventListener('hired:unauthorized', handleUnauthorizedEvent);
    return () => {
      window.removeEventListener('hired:unauthorized', handleUnauthorizedEvent);
    };
  }, [clearSession]);

  // Initialize and restore session on mount using HttpOnly refresh cookie
  useEffect(() => {
    if (initializingRef.current) return;
    initializingRef.current = true;

    const initAuth = async () => {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Auth refresh timed out')), 3500)
      );

      try {
        // Attempt silent refresh via the HttpOnly cookie
        const refreshPromise = authApi.refreshToken();
        const data = (await Promise.race([refreshPromise, timeoutPromise])) as Session;

        if (data && data.accessToken && data.user?.role === 'partner') {
          setSession(data);
        } else {
          clearSession();
        }
      } catch {
        clearSession();
      } finally {
        useB2bAuthStore.getState().setIsLoading(false);
      }
    };

    initAuth();
  }, [clearSession, setSession]);

  const login = async (credentials: Credentials): Promise<void> => {
    const response = await authApi.login(credentials);
    if (response.user?.role !== 'partner') {
      clearSession();
      throw new Error('This account is not authorized to access the company portal.');
    }
    setSession(response);
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  };

  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await authApi.getCurrentCompany();
      useB2bAuthStore.getState().setUser((prev) => (prev ? { ...prev, ...profile } : profile));
    } catch (error) {
      console.error('Failed to refresh company profile:', error);
    }
  };

  const session: Session | null =
    user && token
      ? {
          user,
          accessToken: token,
          refreshToken: '',
        }
      : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        refreshToken: null,
        session,
        isAuthenticated,
        isLoading,
        login,
        setSession,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
