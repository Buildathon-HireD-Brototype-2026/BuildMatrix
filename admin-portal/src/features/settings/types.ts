export interface AdminSettings {
  driver_signup_otp_verification_enabled?: boolean;
  driver_signup_demo_otp?: string;
  driverAuth?: {
    otpVerificationEnabled: boolean;
    demoOtp: string;
  };
  otpVerificationEnabled?: boolean;
  demoOtp?: string;
  updated_at?: string;
}

export interface AdminSettingsResponse {
  success: boolean;
  data: AdminSettings;
  message?: string;
}

export interface UpdateDriverAuthSettingsPayload {
  otpVerificationEnabled?: boolean;
  demoOtp?: string;
}
