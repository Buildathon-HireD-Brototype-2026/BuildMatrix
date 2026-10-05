import { AdminUser, AuthResponse, LoginCredentials } from '../types/auth.types';
import { api } from './api';

export class AuthService {
  /**
   * Log in an admin user.
   * Connects to POST /auth/admin/login once backend is wired.
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    return api.post<AuthResponse>('/auth/admin/login', credentials);
  }

  /**
   * Log out the current admin user session.
   * Connects to POST /auth/admin/logout once backend is wired.
   */
  async logout(): Promise<void> {
    return api.post<void>('/auth/admin/logout');
  }

  /**
   * Retrieve the current authenticated admin user profile.
   * Connects to GET /auth/admin/me once backend is wired.
   */
  async getCurrentAdmin(): Promise<AdminUser> {
    return api.get<AdminUser>('/auth/admin/me');
  }
}

export const authService = new AuthService();
