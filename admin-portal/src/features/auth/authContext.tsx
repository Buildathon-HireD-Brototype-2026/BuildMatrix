import React, { createContext, useEffect, ReactNode, useCallback, useRef } from 'react';
import { LoginCredentials, AuthResponse, AuthContextType } from './types';
import { authApi } from './services/authApi';
import { apiClient } from '../../services/apiClient';
import { STORAGE_KEYS } from '../../app/config';
import { useAuthStore } from './authStore';

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.accessToken);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  const clearSession = useCallback(() => {
    useAuthStore.getState().clearSession();
    apiClient.setAuthToken(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    }
  }, []);

  const setSession = useCallback((response: AuthResponse) => {
    useAuthStore.getState().setSession(response);
    apiClient.setAuthToken(response.accessToken);
    // Explicitly eliminate tokens from localStorage
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      if (response.user) {
        localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(response.user));
      }
    }
  }, []);

  const initializingRef = useRef(false);

  // Initialize and restore session on mount using HttpOnly refresh cookie
  useEffect(() => {
    if (initializingRef.current) return;
    initializingRef.current = true;

    const initAuth = async () => {
      // 3.5s timeout safeguard so network latency never blocks portal boot
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Auth initialization timed out')), 3500)
      );

      try {
        // Attempt silent refresh using the HttpOnly cookie sent automatically by the browser
        const refreshPromise = authApi.refreshToken();
        const data = (await Promise.race([refreshPromise, timeoutPromise])) as AuthResponse;

        if (data && data.accessToken && data.user?.role === 'admin') {
          setSession(data);
        } else {
          clearSession();
        }
      } catch {
        // If token refresh fails on boot, session is unauthenticated
        clearSession();
      } finally {
        useAuthStore.getState().setIsLoading(false);
      }
    };

    initAuth();

    const handleUnauthorizedEvent = () => {
      clearSession();
    };
    window.addEventListener('hired:unauthorized', handleUnauthorizedEvent);
    return () => {
      window.removeEventListener('hired:unauthorized', handleUnauthorizedEvent);
    };
  }, [clearSession, setSession]);

  const login = async (credentials: LoginCredentials): Promise<void> => {
    const response = await authApi.login(credentials);
    if (response.user?.role !== 'admin') {
      clearSession();
      throw new Error('This account is not authorized to access the admin portal.');
    }
    setSession(response);
  };

  const logout = async (): Promise<void> => {
    useAuthStore.getState().setIsLoading(true);
    try {
      await authApi.logout();
    } finally {
      clearSession();
      useAuthStore.getState().setIsLoading(false);
    }
  };

  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await authApi.getCurrentAdmin();
      useAuthStore.getState().setUser((prev) => (prev ? { ...prev, ...profile } : profile));
    } catch (error) {
      console.error('Failed to refresh admin profile:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        refreshToken: null,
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
