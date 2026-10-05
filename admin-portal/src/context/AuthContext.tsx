import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { AdminUser, AuthState, LoginCredentials } from '../types/auth.types';
import { STORAGE_KEYS } from '../utils/constants';

export interface AuthContextType extends AuthState {
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(() => {
    const savedUser = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
    if (savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch {
        return null;
      }
    }
    // Default initial mock admin user for UI review before backend connection
    return {
      id: 'adm-001',
      name: 'Elena Vance',
      email: 'elena.vance@hired.internal',
      role: 'OPS_LEAD',
      avatarUrl:
        'https://lh3.googleusercontent.com/aida/AEtjO1VpFjhADzdS1m5h2iJlwFVrxHou_3m0mGPkzwcdyRcrt_6LrW2GvvcNSDVf8fX8cs--pBHUwEhZ5ADr3gGhcE9CzJVDtbAulvw2-fVNb-2HsC_-VOXjCW-gUxM1fpt0gGKWcPhZmCKImmqJle4XFXV0n2TukCSfDrU9h_GGUUXM5JVMtn0vNzXG0WVCXHds0mdRbQCazG2AfaZacbSbx3HmFwbKHL6iWeeg7DXtfueB3RYszwC8DEZ_AQ',
    };
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) || 'preview-session-token';
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    }
  }, [user]);

  useEffect(() => {
    if (token) {
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    }
  }, [token]);

  const login = async (credentials: LoginCredentials): Promise<void> => {
    setIsLoading(true);
    try {
      // In development / preview, simulate login session
      const sampleUser: AdminUser = {
        id: 'adm-001',
        name: 'Elena Vance',
        email: credentials.email || 'elena.vance@hired.internal',
        role: 'OPS_LEAD',
        avatarUrl:
          'https://lh3.googleusercontent.com/aida/AEtjO1VpFjhADzdS1m5h2iJlwFVrxHou_3m0mGPkzwcdyRcrt_6LrW2GvvcNSDVf8fX8cs--pBHUwEhZ5ADr3gGhcE9CzJVDtbAulvw2-fVNb-2HsC_-VOXjCW-gUxM1fpt0gGKWcPhZmCKImmqJle4XFXV0n2TukCSfDrU9h_GGUUXM5JVMtn0vNzXG0WVCXHds0mdRbQCazG2AfaZacbSbx3HmFwbKHL6iWeeg7DXtfueB3RYszwC8DEZ_AQ',
      };
      setUser(sampleUser);
      setToken('session-token-' + Date.now());
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      setUser(null);
      setToken(null);
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    } finally {
      setIsLoading(false);
    }
  };

  const isAuthenticated = Boolean(user && token);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
