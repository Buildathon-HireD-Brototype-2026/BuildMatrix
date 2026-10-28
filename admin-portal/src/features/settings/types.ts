export interface AdminSettings {
  driver_signup_otp_verification_enabled?: boolean;
  driver_signup_demo_otp?: string;
  driverAuth?: {
    otpVerificationEnabled: boolean;
    demoOtp: string;
  };
  otpVerificationEnabled?: boolean;
  demoOtp?: string;
  smsGateway?: SmsGatewaySettings;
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

export interface SmsGatewaySettings {
  provider: 'whatsapp' | 'fast2sms' | 'twilio' | 'console';
  fast2smsApiKey: string;
  forceLiveSms: boolean;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
  updated_at?: string;
}

export interface SmsGatewaySettingsResponse {
  success: boolean;
  data: SmsGatewaySettings;
  message?: string;
}

export interface UpdateSmsGatewaySettingsPayload {
  provider?: string;
  fast2smsApiKey?: string;
  forceLiveSms?: boolean;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
}

export interface TestSmsDispatchPayload {
  phone: string;
}

export interface TestSmsDispatchResponse {
  success: boolean;
  data?: any;
  message: string;
}
