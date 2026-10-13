export interface SendOtpRequest {
  phone: string;
}

export interface SendOtpResponse {
  success: boolean;
  message: string;
  data?: {
    expiresIn?: number;
    bypass?: boolean;
    demoOtp?: string;
    otpVerificationEnabled?: boolean;
  };
}

export interface VerifyOtpRequest {
  phone: string;
  otp_code: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  message: string;
  data?: {
    verified: boolean;
    bypass?: boolean;
  };
}

export interface DriverAuthSettingsResponse {
  success: boolean;
  message: string;
  data: {
    otpVerificationEnabled: boolean;
    demoOtp: string;
  };
}

export interface RegisterDriverRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export interface RegisterDriverResponse {
  success: boolean;
  message: string;
  data?: unknown;
}