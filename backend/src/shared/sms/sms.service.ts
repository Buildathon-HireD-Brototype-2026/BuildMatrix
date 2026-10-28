import { Injectable, Logger } from '@nestjs/common';
import {
  SmsProviderType,
  SmsSendOptions,
  SmsSendResult,
  TwilioConfig,
  Fast2SmsConfig,
  WhatsAppConfig,
} from './sms.types';
import { pool } from '../database/pool';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  /**
   * Determine effective SMS configuration by checking database system_settings
   * and falling back to environment variables.
   */
  public async getEffectiveConfig(): Promise<{
    provider: SmsProviderType;
    fast2smsApiKey: string;
    forceLiveSms: boolean;
    twilioConfig: TwilioConfig;
    whatsAppConfig: WhatsAppConfig;
  }> {
    let dbSettings: Record<string, string> = {};
    if (!process.env.JEST_WORKER_ID) {
      try {
        const res = await pool.query(
          "SELECT key, value FROM system_settings WHERE key IN ('sms_provider', 'sms_force_live_gateway')",
        );
        if (res && res.rows) {
          for (const row of res.rows) {
            dbSettings[row.key] = row.value;
          }
        }
      } catch {
        // In isolated tests or before migrations
      }
    }

    const providerSetting = (dbSettings['sms_provider'] || process.env.SMS_PROVIDER || 'fast2sms').trim().toLowerCase();
    const fast2smsApiKey = (process.env.FAST2SMS_API_KEY || '').trim();
    const forceLiveSms = (dbSettings['sms_force_live_gateway'] ?? process.env.SMS_FORCE_LIVE_GATEWAY ?? 'true').toLowerCase() === 'true';

    const twilioAccountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
    const twilioAuthToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
    const twilioPhoneNumber = (process.env.TWILIO_PHONE_NUMBER || '').trim();

    const whatsAppPhoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const whatsAppAccessToken = (process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN || '').trim();
    const whatsAppTemplateName = (process.env.WHATSAPP_TEMPLATE_NAME || '').trim();
    const whatsAppApiVersion = (process.env.WHATSAPP_API_VERSION || 'v20.0').trim();

    let provider: SmsProviderType = 'console';
    if (providerSetting === 'fast2sms') {
      provider = fast2smsApiKey ? 'fast2sms' : 'console';
    } else if (providerSetting === 'twilio') {
      provider = (twilioAccountSid && twilioAuthToken && twilioPhoneNumber) ? 'twilio' : 'console';
    } else if (providerSetting === 'whatsapp') {
      provider = (whatsAppPhoneNumberId && whatsAppAccessToken) ? 'whatsapp' : 'console';
    } else if (providerSetting === 'webhook') {
      provider = 'webhook';
    } else if (providerSetting === 'console') {
      provider = 'console';
    } else {
      if (fast2smsApiKey) {
        provider = 'fast2sms';
      } else if (twilioAccountSid && twilioAuthToken && twilioPhoneNumber) {
        provider = 'twilio';
      } else if (whatsAppPhoneNumberId && whatsAppAccessToken) {
        provider = 'whatsapp';
      } else {
        provider = 'console';
      }
    }

    return {
      provider,
      fast2smsApiKey,
      forceLiveSms,
      twilioConfig: {
        accountSid: twilioAccountSid,
        authToken: twilioAuthToken,
        fromNumber: twilioPhoneNumber,
      },
      whatsAppConfig: {
        phoneNumberId: whatsAppPhoneNumberId,
        accessToken: whatsAppAccessToken,
        templateName: whatsAppTemplateName,
        apiVersion: whatsAppApiVersion,
      },
    };
  }

  /**
   * Determine the active SMS provider synchronously (for fallback checks)
   */
  public getActiveProvider(): SmsProviderType {
    const explicitProvider = process.env.SMS_PROVIDER?.trim().toLowerCase();
    if (
      explicitProvider === 'whatsapp' ||
      explicitProvider === 'twilio' ||
      explicitProvider === 'fast2sms' ||
      explicitProvider === 'webhook'
    ) {
      return explicitProvider as SmsProviderType;
    }

    if (process.env.WHATSAPP_PHONE_NUMBER_ID && (process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN)) {
      return 'whatsapp';
    }

    if (process.env.FAST2SMS_API_KEY) {
      return 'fast2sms';
    }

    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
      return 'twilio';
    }

    if (process.env.SMS_WEBHOOK_URL) {
      return 'webhook';
    }

    return 'console';
  }

  /**
   * Dispatch an OTP verification SMS to a user.
   */
  async sendOtp(phone: string, otpCode: string, purpose: string = 'driver_registration'): Promise<SmsSendResult> {
    let message: string;

    if (purpose === 'driver_password_reset') {
      message = `Your HireD password reset code is: ${otpCode}. Valid for 10 minutes. If you did not request this, please ignore.`;
    } else if (purpose === 'driver_registration') {
      message = `Your HireD driver verification code is: ${otpCode}. Valid for 10 minutes. Welcome to HireD!`;
    } else {
      message = `Your HireD security code is: ${otpCode}. Valid for 10 minutes. Do not share this code.`;
    }

    return this.sendSms(phone, message, { otpCode, purpose });
  }

  /**
   * Send a general or OTP SMS to a phone number.
   * Dispatches via live gateway (Fast2SMS / Twilio) in development if configured.
   */
  async sendSms(to: string, message: string, options?: Partial<SmsSendOptions>): Promise<SmsSendResult> {
    const rawPhone = (to || '').trim().replace(/[\s\-\(\)]/g, '');
    const config = await this.getEffectiveConfig();

    // In console / terminal logger mode, log directly to terminal
    if (config.provider === 'console') {
      this.logDevSms(rawPhone, message, options);
      return {
        success: true,
        provider: 'console',
        devOtpLogged: true,
      };
    }

    if (config.provider === 'whatsapp') {
      return this.sendViaWhatsApp(rawPhone, message, options, config.whatsAppConfig, config.forceLiveSms);
    }

    if (config.provider === 'fast2sms' && config.fast2smsApiKey) {
      return this.sendViaFast2Sms(rawPhone, message, options, config.fast2smsApiKey, config.forceLiveSms);
    }

    if (config.provider === 'twilio') {
      return this.sendViaTwilio(rawPhone, message, options, config.twilioConfig, config.forceLiveSms);
    }

    if (config.provider === 'webhook') {
      return this.sendViaWebhook(rawPhone, message, options);
    }

    // Default console fallback when no credentials are configured
    if (!config.fast2smsApiKey) {
      this.logger.warn(`[SmsService] FAST2SMS_API_KEY is not configured in process.env (Infisical / .env). Live SMS cannot be dispatched to Indian mobile numbers via Fast2SMS. Falling back to console logger.`);
    }
    this.logDevSms(rawPhone, message, options);
    return {
      success: true,
      provider: 'console',
      devOtpLogged: true,
    };
  }

  /**
   * Format phone number to international E.164 (+91 for 10-digit Indian numbers)
   */
  private formatE164(phone: string): string {
    if (phone.startsWith('+')) return phone;
    if (phone.length === 10) return `+91${phone}`;
    if (phone.startsWith('91') && phone.length === 12) return `+${phone}`;
    return `+${phone}`;
  }

  /**
   * Clean 10-digit Indian number for domestic gateways like Fast2SMS
   */
  private extract10DigitPhone(phone: string): string {
    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length > 10 && digitsOnly.startsWith('91')) {
      return digitsOnly.slice(2);
    }
    return digitsOnly.slice(-10);
  }

  /**
   * Twilio Gateway Dispatch
   */
  private async sendViaTwilio(
    phone: string,
    message: string,
    options?: Partial<SmsSendOptions>,
    configParam?: TwilioConfig,
    forceLiveSmsParam?: boolean,
  ): Promise<SmsSendResult> {
    const accountSid = (configParam?.accountSid || process.env.TWILIO_ACCOUNT_SID || '').trim();
    const authToken = (configParam?.authToken || process.env.TWILIO_AUTH_TOKEN || '').trim();
    const fromNumber = (configParam?.fromNumber || process.env.TWILIO_PHONE_NUMBER || '').trim();
    const forceLiveSms = forceLiveSmsParam ?? true;

    if (!accountSid || !authToken || !fromNumber) {
      this.logger.warn(`[SmsService] Twilio credentials incomplete. Falling back to console logger.`);
      this.logDevSms(phone, message, options);
      return { success: true, provider: 'console', devOtpLogged: true };
    }

    const formattedTo = this.formatE164(phone);

    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

      const bodyParams = new URLSearchParams();
      bodyParams.append('To', formattedTo);
      bodyParams.append('From', fromNumber);
      bodyParams.append('Body', message);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: bodyParams.toString(),
      });

      let responseData: any = await response.json();

      if (!response.ok) {
        const errorMsg = responseData?.message || `Twilio error status ${response.status}`;
        this.logger.error(`[SmsService] Twilio delivery failed for ${formattedTo}: ${errorMsg}`);
        if (!forceLiveSms && process.env.NODE_ENV !== 'production') {
          this.logDevSms(phone, message, options);
          return { success: true, provider: 'console', devOtpLogged: true };
        }
        return { success: false, provider: 'twilio', error: errorMsg };
      }

      this.logger.log(`[SmsService] Twilio SMS dispatched successfully to ${formattedTo} (SID: ${responseData.sid})`);
      return {
        success: true,
        provider: 'twilio',
        messageId: responseData.sid,
      };
    } catch (err: any) {
      this.logger.error(`[SmsService] Unexpected error sending Twilio SMS to ${formattedTo}: ${err?.message}`);
      if (!forceLiveSms && process.env.NODE_ENV !== 'production') {
        this.logDevSms(phone, message, options);
        return { success: true, provider: 'console', devOtpLogged: true };
      }
      return { success: false, provider: 'twilio', error: err?.message };
    }
  }

  /**
   * Fast2SMS Gateway Dispatch (Popular Indian SMS gateway with free signup trial credits)
   */
  private async sendViaFast2Sms(
    phone: string,
    message: string,
    options?: Partial<SmsSendOptions>,
    apiKeyParam?: string,
    forceLiveSmsParam?: boolean,
  ): Promise<SmsSendResult> {
    const apiKey = (apiKeyParam || process.env.FAST2SMS_API_KEY || '').trim();
    const forceLiveSms = forceLiveSmsParam ?? true;

    if (!apiKey) {
      this.logger.warn(`[SmsService] FAST2SMS_API_KEY not configured. Falling back to console logger.`);
      this.logDevSms(phone, message, options);
      return { success: true, provider: 'console', devOtpLogged: true };
    }

    const tenDigitPhone = this.extract10DigitPhone(phone);

    try {
      const smartOtpId = process.env.FAST2SMS_OTP_ID?.trim();
      const dltSenderId = process.env.FAST2SMS_SENDER_ID?.trim();
      const dltTemplateId = process.env.FAST2SMS_DLT_TEMPLATE_ID?.trim();

      let url = 'https://www.fast2sms.com/dev/bulkV2';
      let payload: Record<string, any>;

      if (smartOtpId && options?.otpCode) {
        // Fast2SMS Smart OTP API Endpoint (/dev/otp/send)
        url = 'https://www.fast2sms.com/dev/otp/send';
        payload = {
          mobile: tenDigitPhone,
          otp_id: smartOtpId,
          otp: options.otpCode,
          otp_expiry: 10,
          otp_length: options.otpCode.length || 6,
        };
      } else if (dltSenderId && dltTemplateId && options?.otpCode) {
        payload = {
          route: 'dlt',
          sender_id: dltSenderId,
          message: dltTemplateId,
          variables_values: options.otpCode,
          numbers: tenDigitPhone,
        };
      } else if (process.env.FAST2SMS_ROUTE === 'q') {
        payload = {
          route: 'q',
          message: message,
          language: 'english',
          flash: 0,
          numbers: tenDigitPhone,
        };
      } else if (options?.otpCode) {
        payload = {
          route: 'otp',
          variables_values: options.otpCode,
          numbers: tenDigitPhone,
        };
      } else {
        payload = {
          route: 'q',
          message: message,
          language: 'english',
          flash: 0,
          numbers: tenDigitPhone,
        };
      }

      const authHeaderName = url.includes('/dev/otp/send') ? 'Authorization' : 'authorization';
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          [authHeaderName]: apiKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      let responseData: any = await response.json();

      const isFailed =
        !response.ok ||
        responseData?.return === false ||
        (responseData?.status_code !== undefined && responseData.status_code !== 200);

      if (isFailed) {
        if (payload.route === 'otp' && responseData?.status_code === 996) {
          this.logger.warn(
            `[SmsService] Fast2SMS OTP route returned code 996 (website verification required). Retrying with Quick SMS (route 'q')...`,
          );
          try {
            const retryPayload = {
              route: 'q',
              message: message,
              language: 'english',
              flash: 0,
              numbers: tenDigitPhone,
            };
            const retryResponse = await fetch('https://www.fast2sms.com/dev/bulkV2', {
              method: 'POST',
              headers: {
                'authorization': apiKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
              body: JSON.stringify(retryPayload),
            });
            const retryData: any = await retryResponse.json();
            if (retryResponse.ok && retryData?.return !== false && (retryData?.status_code === undefined || retryData.status_code === 200)) {
              this.logger.log(`[SmsService] ✅ Fast2SMS dispatched successfully via Quick SMS route 'q' to ${tenDigitPhone} (Request ID: ${retryData?.request_id})`);
              return {
                success: true,
                provider: 'fast2sms',
                messageId: retryData?.request_id,
              };
            } else {
              this.logger.warn(
                `[SmsService] Fast2SMS Quick SMS route 'q' fallback returned status ${retryData?.status_code}: ${retryData?.message}`,
              );
              if (retryData?.message) {
                responseData = retryData;
              }
            }
          } catch (retryErr: any) {
            this.logger.warn(`[SmsService] Fast2SMS route 'q' fallback attempt failed: ${retryErr?.message}`);
          }
        }

        let errorMsg = 'Fast2SMS error';
        if (Array.isArray(responseData?.message)) {
          errorMsg = responseData.message.join(', ');
        } else if (typeof responseData?.message === 'string') {
          errorMsg = responseData.message;
        } else if (responseData?.status_code === 999) {
          errorMsg = 'Fast2SMS requires completing one transaction of ₹100 INR at fast2sms.com to unlock the API route for live SMS.';
        } else if (responseData?.status_code === 996) {
          errorMsg = 'Fast2SMS OTP route requires website verification. Route "q" (Quick SMS) avoids website verification.';
        } else if (responseData?.status_code) {
          errorMsg = `Status ${responseData.status_code}: ${JSON.stringify(responseData)}`;
        } else {
          errorMsg = `Fast2SMS error status ${response.status}`;
        }

        this.logger.error(`[SmsService] Fast2SMS delivery failed for ${tenDigitPhone}: ${errorMsg}`);

        // In non-production environments, always log OTP to console so developer testing is never blocked
        if (process.env.NODE_ENV !== 'production') {
          this.logger.warn(
            `[SmsService] Fast2SMS gateway returned error (${errorMsg}). Falling back to local console OTP logger so testing is not blocked.`,
          );
          this.logDevSms(phone, message, options);
          return { success: true, provider: 'console', devOtpLogged: true };
        }

        return { success: false, provider: 'fast2sms', error: errorMsg };
      }

      const requestBatchId = responseData?.request_id;
      this.logger.log(`[SmsService] ✅ Fast2SMS dispatched successfully to ${tenDigitPhone} (Request ID: ${requestBatchId})`);
      return {
        success: true,
        provider: 'fast2sms',
        messageId: requestBatchId,
      };
    } catch (err: any) {
      this.logger.error(`[SmsService] Unexpected error sending Fast2SMS to ${tenDigitPhone}: ${err?.message}`);
      if (process.env.NODE_ENV !== 'production') {
        this.logDevSms(phone, message, options);
        return { success: true, provider: 'console', devOtpLogged: true };
      }
      return { success: false, provider: 'fast2sms', error: err?.message };
    }
  }

  /**
   * Generic Webhook SMS Gateway
   */
  private async sendViaWebhook(
    phone: string,
    message: string,
    options?: Partial<SmsSendOptions>,
  ): Promise<SmsSendResult> {
    const webhookUrl = process.env.SMS_WEBHOOK_URL?.trim();

    if (!webhookUrl) {
      this.logDevSms(phone, message, options);
      return { success: true, provider: 'console', devOtpLogged: true };
    }

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.SMS_WEBHOOK_SECRET ? { 'X-Webhook-Secret': process.env.SMS_WEBHOOK_SECRET } : {}),
        },
        body: JSON.stringify({
          to: phone,
          message,
          otpCode: options?.otpCode,
          purpose: options?.purpose,
          timestamp: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error(`Webhook responded with status ${response.status}`);
      }

      this.logger.log(`[SmsService] Webhook SMS dispatched successfully to ${phone}`);
      return { success: true, provider: 'webhook' };
    } catch (err: any) {
      this.logger.error(`[SmsService] Webhook SMS delivery failed: ${err?.message}`);
      if (process.env.NODE_ENV !== 'production') {
        this.logDevSms(phone, message, options);
        return { success: true, provider: 'console', devOtpLogged: true };
      }
      return { success: false, provider: 'webhook', error: err?.message };
    }
  }

  /**
   * Format phone number for Meta WhatsApp Cloud API (country code + 10 digits without '+')
   * e.g. 8848096746 -> 918848096746
   */
  private formatWhatsAppRecipient(phone: string): string {
    const clean = phone.replace(/\D/g, '');
    if (clean.length === 10) {
      return `91${clean}`;
    }
    return clean;
  }

  /**
   * Meta WhatsApp Cloud API Dispatch
   */
  private async sendViaWhatsApp(
    phone: string,
    message: string,
    options?: Partial<SmsSendOptions>,
    configParam?: WhatsAppConfig,
    forceLiveSmsParam?: boolean,
  ): Promise<SmsSendResult> {
    const phoneNumberId = (configParam?.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const accessToken = (
      configParam?.accessToken ||
      process.env.WHATSAPP_ACCESS_TOKEN ||
      process.env.WHATSAPP_TOKEN ||
      ''
    ).trim();
    const templateName = (configParam?.templateName || process.env.WHATSAPP_TEMPLATE_NAME || '').trim();
    const apiVersion = (configParam?.apiVersion || process.env.WHATSAPP_API_VERSION || 'v20.0').trim();

    if (!phoneNumberId || !accessToken) {
      this.logger.warn(
        `[SmsService] WhatsApp Cloud API credentials incomplete (WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN missing in Infisical / .env). Falling back to console logger.`,
      );
      this.logDevSms(phone, message, options);
      return { success: true, provider: 'console', devOtpLogged: true };
    }

    const recipient = this.formatWhatsAppRecipient(phone);
    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

    let payload: Record<string, any>;
    if (templateName && options?.otpCode) {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                {
                  type: 'text',
                  text: options.otpCode,
                },
              ],
            },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [
                {
                  type: 'text',
                  text: options.otpCode,
                },
              ],
            },
          ],
        },
      };
    } else {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: false,
          body: message,
        },
      };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      let responseData: any = await response.json();

      if (!response.ok || responseData?.error) {
        const errorMsg =
          responseData?.error?.message ||
          responseData?.message ||
          `WhatsApp API error status ${response.status}`;
        this.logger.error(`[SmsService] WhatsApp delivery failed for ${recipient}: ${errorMsg}`);
        if (process.env.NODE_ENV !== 'production') {
          this.logger.warn(
            `[SmsService] WhatsApp API returned error (${errorMsg}). Falling back to local console OTP logger so testing is not blocked.`,
          );
          this.logDevSms(phone, message, options);
          return { success: true, provider: 'console', devOtpLogged: true };
        }
        return { success: false, provider: 'whatsapp', error: errorMsg };
      }

      const messageId = responseData?.messages?.[0]?.id || 'WAMI_OK';
      this.logger.log(
        `[SmsService] ✅ WhatsApp OTP dispatched successfully to +${recipient} (Message ID: ${messageId})`,
      );
      return {
        success: true,
        provider: 'whatsapp',
        messageId,
      };
    } catch (err: any) {
      this.logger.error(`[SmsService] Unexpected error sending WhatsApp message to ${recipient}: ${err?.message}`);
      if (process.env.NODE_ENV !== 'production') {
        this.logDevSms(phone, message, options);
        return { success: true, provider: 'console', devOtpLogged: true };
      }
      return { success: false, provider: 'whatsapp', error: err?.message };
    }
  }

  /**
   * Console Logger for Local Development / Testing
   */
  private logDevSms(phone: string, message: string, options?: Partial<SmsSendOptions>) {
    const displayPhone = phone.startsWith('+') ? phone : (phone.length === 10 ? `+91 ${phone}` : phone);
    const purpose = options?.purpose || 'General Notification';
    const otpCode = options?.otpCode || 'N/A';

    this.logger.log(`
===================================================
📱 [DEV SMS GATEWAY NOTIFICATION]
To: ${displayPhone}
Purpose: ${purpose}
OTP Code: ${otpCode}
Message: "${message}"
Provider: Console Logger (Configure FAST2SMS_API_KEY in Infisical for live SMS delivery)
===================================================
    `);
  }
}
