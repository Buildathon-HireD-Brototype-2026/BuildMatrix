export interface LoginRequest {
  phone: string;
  password: string;
}

export interface DriverUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: "driver";
  status?: string;
  kyc_status?: "onboarding" | "under_review" | "active" | "rejected" | string;
}

export interface LoginData {
  accessToken: string;
  refreshToken: string;
  user: DriverUser;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: LoginData;
}

export interface RefreshResponse {
  success: boolean;
  message: string;
  data: {
    accessToken: string;
    refreshToken?: string;
  };
}

// ─────────────────────────────────────────────────────────────
// Forgot Password / Reset Password
// ─────────────────────────────────────────────────────────────

export interface ForgotPasswordRequest {
  phone: string;
}

export interface ForgotPasswordData {
  bypass?: boolean;
  demoOtp?: string;
  otpVerificationEnabled?: boolean;
  message?: string;
}

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  data: ForgotPasswordData;
}

export interface ResetPasswordRequest {
  phone: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message: string;
  data: null;
}