import { SmsService } from './sms.service';

describe('SmsService (SMS Gateway Integration)', () => {
  let service: SmsService;
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.SMS_PROVIDER;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
    delete process.env.FAST2SMS_API_KEY;
    delete process.env.FAST2SMS_SENDER_ID;
    delete process.env.FAST2SMS_DLT_TEMPLATE_ID;
    delete process.env.SMS_WEBHOOK_URL;
    service = new SmsService();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Provider Selection', () => {
    it('defaults to console provider when no environment variables are set', () => {
      expect(service.getActiveProvider()).toBe('console');
    });

    it('detects fast2sms when FAST2SMS_API_KEY is present', () => {
      process.env.FAST2SMS_API_KEY = 'FAST2SMS_TEST_KEY';
      expect(service.getActiveProvider()).toBe('fast2sms');
    });

    it('detects twilio when Twilio credentials are present', () => {
      process.env.TWILIO_ACCOUNT_SID = 'AC_TEST_123';
      process.env.TWILIO_AUTH_TOKEN = 'AUTH_TEST_123';
      process.env.TWILIO_PHONE_NUMBER = '+1234567890';

      expect(service.getActiveProvider()).toBe('twilio');
    });

    it('respects explicit SMS_PROVIDER override', () => {
      process.env.SMS_PROVIDER = 'twilio';
      expect(service.getActiveProvider()).toBe('twilio');

      process.env.SMS_PROVIDER = 'fast2sms';
      expect(service.getActiveProvider()).toBe('fast2sms');

      process.env.SMS_PROVIDER = 'console';
      expect(service.getActiveProvider()).toBe('console');
    });
  });

  describe('Console / Developer Fallback Mode', () => {
    it('logs OTP and succeeds without throwing when in console mode', async () => {
      const result = await service.sendOtp('9876543210', '123456', 'driver_registration');
      expect(result.success).toBe(true);
      expect(result.provider).toBe('console');
      expect(result.devOtpLogged).toBe(true);
    });

    it('formats message tailored for driver_registration', async () => {
      const sendSmsSpy = jest.spyOn(service, 'sendSms');
      await service.sendOtp('9876543210', '654321', 'driver_registration');

      expect(sendSmsSpy).toHaveBeenCalledWith(
        '9876543210',
        expect.stringContaining('Your HireD driver verification code is: 654321'),
        expect.objectContaining({ otpCode: '654321', purpose: 'driver_registration' }),
      );
    });

    it('formats message tailored for driver_password_reset', async () => {
      const sendSmsSpy = jest.spyOn(service, 'sendSms');
      await service.sendOtp('9876543210', '998877', 'driver_password_reset');

      expect(sendSmsSpy).toHaveBeenCalledWith(
        '9876543210',
        expect.stringContaining('Your HireD password reset code is: 998877'),
        expect.objectContaining({ otpCode: '998877', purpose: 'driver_password_reset' }),
      );
    });
  });

  describe('Twilio Dispatch', () => {
    beforeEach(() => {
      process.env.SMS_PROVIDER = 'twilio';
      process.env.TWILIO_ACCOUNT_SID = 'AC_TEST_SID';
      process.env.TWILIO_AUTH_TOKEN = 'TEST_TOKEN';
      process.env.TWILIO_PHONE_NUMBER = '+10000000000';
      process.env.NODE_ENV = 'production';
    });

    it('dispatches SMS via Twilio API when configured', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ sid: 'SM1234567890', status: 'queued' }),
      });
      global.fetch = mockFetch;

      const result = await service.sendSms('9876543210', 'Your OTP is 123456');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.twilio.com/2010-04-01/Accounts/AC_TEST_SID/Messages.json',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/x-www-form-urlencoded',
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.provider).toBe('twilio');
      expect(result.messageId).toBe('SM1234567890');
    });

    it('handles Twilio API errors in production gracefully', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Invalid recipient phone number' }),
      });
      global.fetch = mockFetch;

      const result = await service.sendSms('12345', 'Your OTP is 123456');
      expect(result.success).toBe(false);
      expect(result.provider).toBe('twilio');
      expect(result.error).toContain('Invalid recipient phone number');
    });
  });

  describe('Fast2SMS Dispatch (India Domestic)', () => {
    beforeEach(() => {
      process.env.SMS_PROVIDER = 'fast2sms';
      process.env.FAST2SMS_API_KEY = 'FAST2SMS_SECRET';
      process.env.NODE_ENV = 'production';
    });

    it('dispatches to new Fast2SMS Smart OTP endpoint (/dev/otp/send) when FAST2SMS_OTP_ID is set', async () => {
      process.env.FAST2SMS_OTP_ID = 'MY_SMART_OTP_ID';

      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          return: true,
          status_code: 200,
          request_id: 'REQ_SMART_OTP_1',
          message: 'OTP sent successfully',
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('9876543210', '998877', 'driver_password_reset');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.fast2sms.com/dev/otp/send',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'FAST2SMS_SECRET',
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({
            mobile: '9876543210',
            otp_id: 'MY_SMART_OTP_ID',
            otp: '998877',
            otp_expiry: 10,
            otp_length: 6,
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.provider).toBe('fast2sms');
      expect(result.messageId).toBe('REQ_SMART_OTP_1');

      delete process.env.FAST2SMS_OTP_ID;
    });

    it('dispatches OTP route to Fast2SMS API endpoint', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ return: true, request_id: 'REQ_FAST2SMS_999' }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('+919876543210', '789123', 'driver_registration');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.fast2sms.com/dev/bulkV2',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            authorization: 'FAST2SMS_SECRET',
            'Content-Type': 'application/json',
            Accept: 'application/json',
          }),
          body: JSON.stringify({
            route: 'otp',
            variables_values: '789123',
            numbers: '9876543210',
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.provider).toBe('fast2sms');
      expect(result.messageId).toBe('REQ_FAST2SMS_999');
    });

    it('uses DLT route when sender_id and dlt_template_id are configured', async () => {
      process.env.FAST2SMS_SENDER_ID = 'HIREDT';
      process.env.FAST2SMS_DLT_TEMPLATE_ID = '1207161234567890';

      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ return: true, request_id: 'REQ_FAST2SMS_DLT_1' }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('9876543210', '456789', 'driver_registration');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.fast2sms.com/dev/bulkV2',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            route: 'dlt',
            sender_id: 'HIREDT',
            message: '1207161234567890',
            variables_values: '456789',
            numbers: '9876543210',
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.provider).toBe('fast2sms');
      expect(result.messageId).toBe('REQ_FAST2SMS_DLT_1');
    });

    it('handles Fast2SMS status 996 string error message without truncating to first character', async () => {
      const fullError = 'Before using OTP Message API, complete website verification. Visit OTP Message menu or use DLT SMS API.';
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          status_code: 996,
          message: fullError,
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendSms('9876543210', 'Your OTP is 123456');
      expect(result.success).toBe(false);
      expect(result.provider).toBe('fast2sms');
      expect(result.error).toBe(fullError);
    });

    it('falls back to console in non-production when Fast2SMS fails', async () => {
      process.env.NODE_ENV = 'development';
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          status_code: 996,
          message: 'Website verification required',
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('9876543210', '654321', 'driver_password_reset');
      expect(result.success).toBe(true);
      expect(result.provider).toBe('console');
      expect(result.devOtpLogged).toBe(true);
    });
  });

  describe('WhatsApp Cloud API Dispatch', () => {
    beforeEach(() => {
      process.env.SMS_PROVIDER = 'whatsapp';
      process.env.WHATSAPP_PHONE_NUMBER_ID = 'PHONE_NUM_ID_123';
      process.env.WHATSAPP_ACCESS_TOKEN = 'WA_TOKEN_XYZ';
      process.env.NODE_ENV = 'production';
    });

    it('dispatches OTP via WhatsApp Cloud API text format', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          messaging_product: 'whatsapp',
          contacts: [{ input: '918848096746', wa_id: '918848096746' }],
          messages: [{ id: 'wamid.HBgMOTEx' }],
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('+91 8848096746', '603632', 'driver_password_reset');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://graph.facebook.com/v20.0/PHONE_NUM_ID_123/messages',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer WA_TOKEN_XYZ',
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: '918848096746',
            type: 'text',
            text: {
              preview_url: false,
              body: 'Your HireD password reset code is: 603632. Valid for 10 minutes. If you did not request this, please ignore.',
            },
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.provider).toBe('whatsapp');
      expect(result.messageId).toBe('wamid.HBgMOTEx');
    });

    it('dispatches template format when WHATSAPP_TEMPLATE_NAME is configured', async () => {
      process.env.WHATSAPP_TEMPLATE_NAME = 'otp_template';

      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          messaging_product: 'whatsapp',
          messages: [{ id: 'wamid.TEMPLATE_OK' }],
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('8848096746', '123456', 'driver_registration');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://graph.facebook.com/v20.0/PHONE_NUM_ID_123/messages',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: '918848096746',
            type: 'template',
            template: {
              name: 'otp_template',
              language: { code: 'en' },
              components: [
                {
                  type: 'body',
                  parameters: [{ type: 'text', text: '123456' }],
                },
                {
                  type: 'button',
                  sub_type: 'url',
                  index: '0',
                  parameters: [{ type: 'text', text: '123456' }],
                },
              ],
            },
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.provider).toBe('whatsapp');

      delete process.env.WHATSAPP_TEMPLATE_NAME;
    });

    it('handles Meta Graph API errors in production gracefully', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            message: 'Invalid OAuth access token.',
            type: 'OAuthException',
            code: 190,
          },
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendSms('8848096746', 'Your OTP is 123456');
      expect(result.success).toBe(false);
      expect(result.provider).toBe('whatsapp');
      expect(result.error).toContain('Invalid OAuth access token');
    });

    it('falls back to console in non-production when Meta API returns an error', async () => {
      process.env.NODE_ENV = 'development';
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            message: 'Template not found',
            code: 100,
          },
        }),
      });
      global.fetch = mockFetch;

      const result = await service.sendOtp('8848096746', '777888', 'driver_registration');
      expect(result.success).toBe(true);
      expect(result.provider).toBe('console');
      expect(result.devOtpLogged).toBe(true);
    });
  });
});
