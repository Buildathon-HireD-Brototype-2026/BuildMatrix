import { api, setAccessToken } from '../../../services/api';
import { storage, STORAGE_KEYS } from '../../../services/storage';
import type { ApiResponse, CompanyUser, Credentials, ForgotPasswordResponse, ResetPasswordRequest, Session } from '../types';
import { forgotPasswordSchema, loginSchema, resetPasswordSchema, type ResetPasswordValues } from '../auth.schema';

export class AuthApi {
  /**
   * Log in a company user.
   * Endpoint: POST /api/v1/company/login
   */
  async login(credentials: Credentials): Promise<Session> {
    const { data } = await api.post<ApiResponse<Session>>('/company/login', loginSchema.parse(credentials));
    if (
      data?.success !== true ||
      !data.data?.accessToken ||
      !['partner', 'admin'].includes(data.data.user?.role)
    ) {
      throw new Error('Unable to establish a company session. Please try again.');
    }
    setAccessToken(data.data.accessToken);
    // Eliminate tokens from localStorage and client document.cookie
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
    if (data.data.user) {
      storage.set(STORAGE_KEYS.AUTH_USER, data.data.user);
    }
    return data.data;
  }

  /**
   * Refresh company tokens using httpOnly cookie (or optional explicit token).
   * Endpoint: POST /api/v1/company/refresh
   */
  async refreshToken(refreshToken?: string): Promise<Session> {
    const { data } = await api.post<ApiResponse<Session>>(
      '/company/refresh',
      refreshToken ? { refreshToken } : {}
    );
    if (data?.success !== true || !data.data?.accessToken) {
      throw new Error('Unable to refresh company session.');
    }
    setAccessToken(data.data.accessToken);
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
    if (data.data.user) {
      storage.set(STORAGE_KEYS.AUTH_USER, data.data.user);
    }
    return data.data;
  }

  /**
   * Request password reset instructions.
   * Endpoint: POST /api/v1/company/forgot-password
   */
  async forgotPassword(email: string): Promise<ForgotPasswordResponse | undefined> {
    const { data } = await api.post<ApiResponse<ForgotPasswordResponse>>('/company/forgot-password', forgotPasswordSchema.parse({ email }));
    if (data?.success !== true) throw new Error('Unable to request password reset instructions. Please try again.');
    return data?.data || undefined;
  }

  /**
   * Reset company password with OTP or reset token.
   * Endpoint: POST /api/v1/company/reset-password
   */
  async resetPassword(values: ResetPasswordValues): Promise<void> {
    const validated = resetPasswordSchema.parse(values);
    const payload: ResetPasswordRequest & { otp?: string; token?: string } = {
      email: validated.email,
      ...(validated.verificationMethod === 'otp'
        ? { otp: validated.verificationCode }
        : { token: validated.verificationCode }),
      newPassword: validated.newPassword,
      confirmPassword: validated.confirmPassword,
    };
    const { data } = await api.post<ApiResponse<null>>('/company/reset-password', payload);
    if (data?.success !== true) {
      throw new Error((data as any)?.message || 'Unable to reset your password. Please try again.');
    }
  }

  /**
   * Log out company session and clear httpOnly cookie.
   * Endpoint: POST /api/v1/company/logout
   */
  async logout(): Promise<void> {
    try {
      await api.post('/company/logout');
    } catch {
      // Best-effort logout if network fails
    }
    setAccessToken();
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.remove(STORAGE_KEYS.AUTH_USER);
  }

  /**
   * Retrieve the current authenticated company user profile.
   * Endpoint: GET /api/v1/company/profile
   */
  async getCurrentCompany(): Promise<CompanyUser> {
    const { data } = await api.get<ApiResponse<CompanyUser>>('/company/profile');
    if (data?.success !== true || !data.data) {
      throw new Error('Unable to fetch company profile.');
    }
    return data.data;
  }

  /**
   * Retrieve company auth settings (Strict Mode vs Bypass Mode).
   * Endpoint: GET /api/v1/company/auth-settings with fallback to /public/auth-settings
   */
  async getAuthSettings(): Promise<{
    otpVerificationEnabled: boolean;
    demoOtp?: string;
    bypassMode?: boolean;
    bypass?: boolean;
    strictMode?: boolean;
  }> {
    try {
      const { data } = await api.get<ApiResponse<{
        otpVerificationEnabled: boolean;
        demoOtp?: string;
        bypassMode?: boolean;
        bypass?: boolean;
        strictMode?: boolean;
      }>>('/company/auth-settings');
      if (data?.data) {
        const isBypass = data.data.bypassMode ?? !data.data.otpVerificationEnabled;
        return {
          otpVerificationEnabled: data.data.otpVerificationEnabled,
          demoOtp: data.data.demoOtp,
          bypassMode: isBypass,
          bypass: data.data.bypass ?? isBypass,
          strictMode: data.data.strictMode ?? data.data.otpVerificationEnabled,
        };
      }
      return { otpVerificationEnabled: true, bypassMode: false, bypass: false, strictMode: true };
    } catch {
      // Fallback: try public platform auth settings
      try {
        const { data: pubData } = await api.get<ApiResponse<{
          strictMode?: boolean;
          bypassMode?: boolean;
        }>>('/public/auth-settings');
        if (pubData?.data) {
          const isBypass = Boolean(pubData.data.bypassMode);
          return {
            otpVerificationEnabled: !isBypass,
            bypassMode: isBypass,
            bypass: isBypass,
            strictMode: !isBypass,
          };
        }
      } catch {
        // network error / offline
      }
      return { otpVerificationEnabled: true, bypassMode: false, bypass: false, strictMode: true };
    }
  }
}

export const authApi = new AuthApi();
export const authService = authApi;
