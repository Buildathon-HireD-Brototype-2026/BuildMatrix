import React, { createContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import type { CompanyUser, Credentials, Session, AuthContextType } from './types';
import { authApi } from './services/authApi';
import { setAccessToken } from '../../services/api';
import { storage, STORAGE_KEYS } from '../../services/storage';

export const AuthContext = createContext<AuthContextType | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<CompanyUser | null>(() => {
    const hasRefreshToken = storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) || storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN);
    if (!hasRefreshToken) return null;
    return storage.get<CompanyUser>(STORAGE_KEYS.AUTH_USER);
  });
  const [token, setToken] = useState<string | null>(() => {
    const hasRefreshToken = storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) || storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN);
    if (!hasRefreshToken) return null;
    return storage.get<string>(STORAGE_KEYS.AUTH_TOKEN) || storage.cookies.get(STORAGE_KEYS.AUTH_TOKEN);
  });
  const [refreshToken, setRefreshToken] = useState<string | null>(() => storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) || storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN));

  // Fast path: if no stored refresh token exists, do not block initial render with loading screen
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const hasStoredRefreshToken = Boolean(
      storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) ||
      storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN)
    );
    return hasStoredRefreshToken;
  });

  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
    setRefreshToken(null);
    setAccessToken();
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.remove(STORAGE_KEYS.AUTH_USER);
  }, []);

  const setSession = useCallback((sessionData: Session) => {
    setUser(sessionData.user);
    setToken(sessionData.accessToken);
    setAccessToken(sessionData.accessToken);
    if (sessionData.refreshToken) {
      setRefreshToken(sessionData.refreshToken);
      storage.set(STORAGE_KEYS.REFRESH_TOKEN, sessionData.refreshToken);
      storage.cookies.set(STORAGE_KEYS.REFRESH_TOKEN, sessionData.refreshToken);
    }
    storage.set(STORAGE_KEYS.AUTH_USER, sessionData.user);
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

  // Initialize and restore session on mount using refresh token in storage or cookie
  useEffect(() => {
    if (initializingRef.current) return;
    initializingRef.current = true;

    const initAuth = async () => {
      const storedRefreshToken =
        storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) ||
        storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN);

      if (!storedRefreshToken) {
        clearSession();
        setIsLoading(false);
        return;
      }

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Auth refresh timed out')), 3500)
      );

      try {
        const refreshPromise = authApi.refreshToken(storedRefreshToken);
        const data = (await Promise.race([refreshPromise, timeoutPromise])) as Session;

        if (data && data.accessToken) {
          setSession(data);
        } else {
          clearSession();
        }
      } catch {
        clearSession();
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [clearSession, setSession]);

  const login = async (credentials: Credentials): Promise<void> => {
    const response = await authApi.login(credentials);
    setSession(response);
  };

  const logout = async (): Promise<void> => {
    await authApi.logout();
    clearSession();
  };

  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await authApi.getCurrentCompany();
      setUser((prev) => (prev ? { ...prev, ...profile } : profile));
    } catch (error) {
      console.error('Failed to refresh company profile:', error);
    }
  };

  const session: Session | null =
    user && token
      ? {
          user,
          accessToken: token,
          refreshToken: refreshToken || '',
        }
      : null;

  const isAuthenticated = Boolean(user && token);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        refreshToken,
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
