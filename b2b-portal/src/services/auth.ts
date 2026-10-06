import { api } from './api';
import type { ApiResponse, Credentials, ResetPasswordRequest, Session } from '../types/auth';
import { forgotPasswordSchema, loginSchema, resetPasswordSchema, type ResetPasswordValues } from '../features/auth/auth.schema';

export const authService = {
  async login(credentials: Credentials): Promise<Session> {
    const { data } = await api.post<ApiResponse<Session>>('/company/login', loginSchema.parse(credentials));
    if (data?.success !== true || !data.data?.accessToken || !data.data?.refreshToken ||
      !['partner', 'admin'].includes(data.data.user?.role)) {
      throw new Error('Unable to establish a company session. Please try again.');
    }
    return data.data;
  },
  async forgotPassword(email: string): Promise<void> {
    const { data } = await api.post<ApiResponse<null>>('/company/forgot-password', forgotPasswordSchema.parse({ email }));
    if (data?.success !== true) throw new Error('Unable to request password reset instructions. Please try again.');
  },
  async resetPassword(values: ResetPasswordValues): Promise<void> {
    const validated = resetPasswordSchema.parse(values);
    const payload: ResetPasswordRequest = {
      email: validated.email, newPassword: validated.newPassword, confirmPassword: validated.confirmPassword,
      ...(validated.verificationMethod === 'otp' ? { otp: validated.verificationCode } : { token: validated.verificationCode }),
    };
    const { data } = await api.post<ApiResponse<null>>('/company/reset-password', payload);
    if (data?.success !== true) throw new Error('Unable to reset your password. Please try again.');
  },
  async logout(): Promise<void> { await api.post('/company/logout'); },
};
