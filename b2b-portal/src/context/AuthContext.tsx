import { createContext, useState, type ReactNode } from 'react';
import { authService } from '../services/auth';
import { setAccessToken } from '../services/api';
import type { Credentials, Session } from '../types/auth';

interface AuthContextValue {
  session: Session | null;
  login: (credentials: Credentials) => Promise<void>;
  logout: () => Promise<void>;
}
export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Tokens stay in memory; a reload requires signing in again.
  const [session, setSession] = useState<Session | null>(null);
  async function login(credentials: Credentials) {
    const next = await authService.login(credentials);
    setAccessToken(next.accessToken);
    setSession(next);
  }
  async function logout() {
    await authService.logout();
    setAccessToken();
    setSession(null);
  }
  return <AuthContext.Provider value={{ session, login, logout }}>{children}</AuthContext.Provider>;
}
