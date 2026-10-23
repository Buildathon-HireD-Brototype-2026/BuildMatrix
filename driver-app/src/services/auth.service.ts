import { api } from "./api";

import { ENDPOINTS } from "../constants/endpoints";
import type {
  LoginRequest,
  LoginResponse,
  ForgotPasswordResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
} from "../types/auth";

export const loginDriver = async (
  credentials: LoginRequest,
): Promise<LoginResponse> => {
  const response = await api.post<LoginResponse>(
    ENDPOINTS.AUTH.LOGIN,
    {
      phone: credentials.phone.trim(),
      password: credentials.password.trim(),
    },
  );

  return response.data;
};

/**
 * Request a password reset OTP for the given phone number.
 * Endpoint: POST /api/v1/driver/forgot-password
 */
export const forgotPassword = async (
  phone: string,
): Promise<ForgotPasswordResponse> => {
  const response = await api.post<ForgotPasswordResponse>(
    ENDPOINTS.AUTH.FORGOT_PASSWORD,
    { phone: phone.trim() },
  );
  return response.data;
};

/**
 * Reset driver password using a verified OTP + new password.
 * Endpoint: POST /api/v1/driver/reset-password
 */
export const resetPassword = async (
  payload: ResetPasswordRequest,
): Promise<ResetPasswordResponse> => {
  const response = await api.post<ResetPasswordResponse>(
    ENDPOINTS.AUTH.RESET_PASSWORD,
    {
      phone: payload.phone.trim(),
      otp: payload.otp.trim(),
      newPassword: payload.newPassword.trim(),
      confirmPassword: payload.confirmPassword.trim(),
    },
  );
  return response.data;
};