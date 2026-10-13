export interface AdminUser {
  id: number | string;
  email: string;
  name: string;
  role: string;
  phone?: string | null;
  status?: string;
  company_id?: number | null;
  avatarUrl?: string;
  createdAt?: string;
}

export interface AuthState {
  user: AdminUser | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password?: string;
}

export interface AuthResponse {
  user: AdminUser;
  accessToken: string;
  refreshToken?: string;
}

export interface AuthContextType extends AuthState {
  login: (credentials: LoginCredentials) => Promise<void>;
  setSession: (response: AuthResponse) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}
