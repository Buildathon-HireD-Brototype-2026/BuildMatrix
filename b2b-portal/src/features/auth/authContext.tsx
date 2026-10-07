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
  const [user, setUser] = useState<CompanyUser | null>(() => storage.get<CompanyUser>(STORAGE_KEYS.AUTH_USER));
  const [token, setToken] = useState<string | null>(() => storage.get<string>(STORAGE_KEYS.AUTH_TOKEN) || storage.cookies.get(STORAGE_KEYS.AUTH_TOKEN));
  const [refreshToken, setRefreshToken] = useState<string | null>(() => storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) || storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN));
  const [isLoading, setIsLoading] = useState<boolean>(true);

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

  // Initialize and restore session on mount using refresh token in storage or cookie
  useEffect(() => {
    if (initializingRef.current) return;
    initializingRef.current = true;

    const initAuth = async () => {
      const storedRefreshToken =
        storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN) ||
        storage.cookies.get(STORAGE_KEYS.REFRESH_TOKEN);

      if (!storedRefreshToken) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await authApi.refreshToken(storedRefreshToken);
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
