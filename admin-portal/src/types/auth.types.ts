export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'OPS_LEAD' | 'DISPATCHER' | 'FINANCE_ADMIN';
  avatarUrl?: string;
  createdAt?: string;
}

export interface AuthState {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password?: string;
  otp?: string;
}

export interface AuthResponse {
  user: AdminUser;
  accessToken: string;
  refreshToken?: string;
}
