export type SmsProviderType = 'whatsapp' | 'twilio' | 'fast2sms' | 'webhook' | 'console';

export interface SmsSendOptions {
  to: string;
  message: string;
  otpCode?: string;
  purpose?: string;
}

export interface SmsSendResult {
  success: boolean;
  messageId?: string;
  provider: SmsProviderType;
  error?: string;
  devOtpLogged?: boolean;
}

export interface WhatsAppConfig {
  phoneNumberId: string;
  accessToken: string;
  templateName?: string;
  apiVersion?: string;
}

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  fromNumber: string;
}

export interface Fast2SmsConfig {
  apiKey: string;
}
