import React, { createContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { AdminUser, LoginCredentials, AuthResponse, AuthContextType } from './types';
import { authApi } from './services/authApi';
import { apiClient } from '../../services/apiClient';
import { STORAGE_KEYS } from '../../app/config';

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => {
    const storedToken = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (storedToken) {
      apiClient.setAuthToken(storedToken);
    }
    return storedToken;
  });

  const [refreshToken, setRefreshToken] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  });

  // Fast-path: If no existing session token/refresh exists, do not block initial render
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const hasExistingSession = Boolean(
      localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ||
      localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
    );
    return hasExistingSession;
  });

  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
    setRefreshToken(null);
    apiClient.setAuthToken(null);
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
  }, []);

  const setSession = useCallback((response: AuthResponse) => {
    setUser(response.user);
    setToken(response.accessToken);
    apiClient.setAuthToken(response.accessToken);
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.accessToken);
    localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(response.user));
    if (response.refreshToken) {
      setRefreshToken(response.refreshToken);
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.refreshToken);
    }
  }, []);

  const initializingRef = useRef(false);

  // Initialize and restore session on mount using stored token or httpOnly refresh cookie
  useEffect(() => {
    if (initializingRef.current) return;
    initializingRef.current = true;

    const storedRefreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    const storedAuthToken = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);

    // If first-time opening with no stored credentials, finish loading immediately
    if (!storedRefreshToken && !storedAuthToken) {
      setIsLoading(false);
      return;
    }

    const initAuth = async () => {
      // 3.5s timeout safeguard so network latency never blocks portal boot
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Auth initialization timed out')), 3500)
      );

      try {
        const refreshPromise = authApi.refreshToken(storedRefreshToken || undefined);
        const data = (await Promise.race([refreshPromise, timeoutPromise])) as AuthResponse;

        if (data && data.accessToken) {
          setSession(data);
        } else {
          clearSession();
        }
      } catch {
        // STRICT: If token refresh fails on boot, the session is invalid or expired.
        // NEVER retain stale credentials. Clear session immediately to trigger login redirect.
        clearSession();
      } finally {
        setIsLoading(false);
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
    setSession(response);
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await authApi.logout();
    } finally {
      clearSession();
      setIsLoading(false);
    }
  };

  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await authApi.getCurrentAdmin();
      setUser((prev) => (prev ? { ...prev, ...profile } : profile));
    } catch (error) {
      console.error('Failed to refresh admin profile:', error);
    }
  };

  const isAuthenticated = Boolean(user && token);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        refreshToken,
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
