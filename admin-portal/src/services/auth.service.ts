import { AdminUser, AuthResponse, LoginCredentials, ApiResponse } from '../types/auth.types';
import { api } from './api';

export class AuthService {
  /**
   * Log in an admin user.
   * Endpoint: POST /api/v1/admin/login
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const res = await api.post<ApiResponse<AuthResponse> | AuthResponse>('/admin/login', credentials);
    if ('data' in res && res.data && 'accessToken' in res.data) {
      return res.data;
    }
    return res as AuthResponse;
  }

  /**
   * Refresh admin JWT tokens.
   * Endpoint: POST /api/v1/admin/refresh
   */
  async refreshToken(refreshToken?: string): Promise<AuthResponse> {
    const res = await api.post<ApiResponse<AuthResponse> | AuthResponse>(
      '/admin/refresh',
      refreshToken ? { refreshToken } : {}
    );
    if ('data' in res && res.data && 'accessToken' in res.data) {
      return res.data;
    }
    return res as AuthResponse;
  }

  /**
   * Log out the current admin user session and revoke refresh tokens on backend.
   * Endpoint: POST /api/v1/admin/logout
   */
  async logout(): Promise<void> {
    try {
      await api.post('/admin/logout');
    } catch {
      // Best-effort logout if network fails
    }
  }

  /**
   * Retrieve the current authenticated admin user profile.
   * Endpoint: GET /api/v1/admin/profile
   */
  async getCurrentAdmin(): Promise<AdminUser> {
    const res = await api.get<ApiResponse<AdminUser> | AdminUser>('/admin/profile');
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as AdminUser;
  }
}

export const authService = new AuthService();
