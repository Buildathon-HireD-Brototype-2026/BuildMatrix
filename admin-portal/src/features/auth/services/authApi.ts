import { AdminUser, AuthResponse, LoginCredentials } from '../types';
import { ApiResponse } from '../../../types/common';
import { apiClient } from '../../../services/apiClient';

export class AuthApi {
  /**
   * Log in an admin user.
   * Endpoint: POST /api/v1/admin/login
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const res = await apiClient.post<ApiResponse<AuthResponse> | AuthResponse>('/admin/login', credentials);
    if ('data' in res && res.data && 'accessToken' in res.data) {
      return res.data;
    }
    return res as AuthResponse;
  }

  /**
   * Refresh admin JWT tokens using httpOnly cookie.
   * Endpoint: POST /api/v1/admin/refresh
   */
  async refreshToken(refreshToken?: string): Promise<AuthResponse> {
    const res = await apiClient.post<ApiResponse<AuthResponse> | AuthResponse>(
      '/admin/refresh',
      refreshToken ? { refreshToken } : {}
    );
    if ('data' in res && res.data && 'accessToken' in res.data) {
      return res.data;
    }
    return res as AuthResponse;
  }

  /**
   * Log out the current admin user session and clear httpOnly cookie.
   * Endpoint: POST /api/v1/admin/logout
   */
  async logout(): Promise<void> {
    try {
      await apiClient.post('/admin/logout');
    } catch {
      // Best-effort logout if network fails
    }
  }

  /**
   * Retrieve the current authenticated admin user profile.
   * Endpoint: GET /api/v1/admin/profile
   */
  async getCurrentAdmin(): Promise<AdminUser> {
    const res = await apiClient.get<ApiResponse<AdminUser> | AdminUser>('/admin/profile');
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as AdminUser;
  }

  /**
   * Retrieve platform public authentication settings (Strict vs Bypass Mode)
   * Endpoint: GET /api/v1/public/auth-settings
   */
  async getPublicAuthSettings(): Promise<{ strictMode: boolean; bypassMode: boolean }> {
    try {
      const res = await apiClient.get<ApiResponse<{ strictMode: boolean; bypassMode: boolean }> | { strictMode: boolean; bypassMode: boolean }>('/public/auth-settings');
      if ('data' in res && res.data) {
        return res.data;
      }
      return res as { strictMode: boolean; bypassMode: boolean };
    } catch {
      return { strictMode: true, bypassMode: false };
    }
  }
}

export const authApi = new AuthApi();
export const authService = authApi;
