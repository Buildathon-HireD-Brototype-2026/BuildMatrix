import React, { createContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { AdminUser, AuthState, LoginCredentials, AuthResponse } from '../types/auth.types';
import { authService } from '../services/auth.service';
import { api } from '../services/api';

export interface AuthContextType extends AuthState {
  login: (credentials: LoginCredentials) => Promise<void>;
  setSession: (response: AuthResponse) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
    setRefreshToken(null);
    api.setAuthToken(null);
  }, []);

  const setSession = useCallback((response: AuthResponse) => {
    setUser(response.user);
    setToken(response.accessToken);
    api.setAuthToken(response.accessToken);
    if (response.refreshToken) {
      setRefreshToken(response.refreshToken);
    }
  }, []);

  const initializingRef = React.useRef(false);

  // Initialize and restore session on mount using httpOnly refresh token cookie
  useEffect(() => {
    if (initializingRef.current) return;
    initializingRef.current = true;

    const initAuth = async () => {
      try {
        const data = await authService.refreshToken();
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

  const login = async (credentials: LoginCredentials): Promise<void> => {
    const response = await authService.login(credentials);
    setSession(response);
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await authService.logout();
    } finally {
      clearSession();
      setIsLoading(false);
    }
  };

  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await authService.getCurrentAdmin();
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
