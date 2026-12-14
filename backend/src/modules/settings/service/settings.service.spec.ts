import { SettingsService } from './settings.service';
import { pool } from '../../../shared/database/pool';

jest.mock('../../../shared/database/pool', () => ({
  pool: {
    query: jest.fn(),
  },
}));

describe('SettingsService - Company & Driver Auth Settings', () => {
  let settingsService: SettingsService;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.COMPANY_OTP_VERIFICATION_ENABLED;
    delete process.env.COMPANY_DEMO_OTP;
    jest.clearAllMocks();
    settingsService = new SettingsService();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('getCompanyAuthSettings()', () => {
    it('should default to bypass mode (otpVerificationEnabled: false) with demo OTP 123456', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // key: company_otp_verification_enabled
      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // key: company_demo_otp

      const settings = await settingsService.getCompanyAuthSettings();
      expect(settings.otpVerificationEnabled).toBe(false);
      expect(settings.demoOtp).toBe('123456');
    });

    it('should activate bypass mode when COMPANY_OTP_VERIFICATION_ENABLED is false in environment', async () => {
      process.env.COMPANY_OTP_VERIFICATION_ENABLED = 'false';
      process.env.COMPANY_DEMO_OTP = '999888';

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ value: 'true' }] });
      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ value: '123456' }] });

      const settings = await settingsService.getCompanyAuthSettings();
      expect(settings.otpVerificationEnabled).toBe(false);
      expect(settings.demoOtp).toBe('999888');
    });

    it('should activate bypass mode when company_otp_verification_enabled is false in system settings table', async () => {
      (pool.query as jest.Mock).mockImplementation((query: string, params: any[]) => {
        if (params[0] === 'company_otp_verification_enabled') {
          return Promise.resolve({ rows: [{ value: 'false' }] });
        }
        if (params[0] === 'company_demo_otp') {
          return Promise.resolve({ rows: [{ value: '555666' }] });
        }
        return Promise.resolve({ rows: [] });
      });

      const settings = await settingsService.getCompanyAuthSettings();
      expect(settings.otpVerificationEnabled).toBe(false);
      expect(settings.demoOtp).toBe('555666');
    });

    it('should dynamically read custom demo OTP without hardcoding', async () => {
      (pool.query as jest.Mock).mockImplementation((query: string, params: any[]) => {
        if (params[0] === 'company_otp_verification_enabled') {
          return Promise.resolve({ rows: [{ value: 'false' }] });
        }
        if (params[0] === 'company_demo_otp') {
          return Promise.resolve({ rows: [{ value: '789456' }] });
        }
        return Promise.resolve({ rows: [] });
      });

      const settings = await settingsService.getCompanyAuthSettings();
      expect(settings.demoOtp).toBe('789456');
    });
  });

  describe('updateCompanyAuthSettings()', () => {
    it('should update company OTP settings and return the new values', async () => {
      (pool.query as jest.Mock).mockImplementation((query: string, params: any[]) => {
        if (params && params[0] === 'company_otp_verification_enabled') {
          return Promise.resolve({ rows: [{ key: 'company_otp_verification_enabled', value: 'false' }] });
        }
        if (params && params[0] === 'company_demo_otp') {
          return Promise.resolve({ rows: [{ key: 'company_demo_otp', value: '456123' }] });
        }
        return Promise.resolve({ rows: [] });
      });

      const result = await settingsService.updateCompanyAuthSettings(false, '456123');
      expect(result.otpVerificationEnabled).toBe(false);
      expect(result.demoOtp).toBe('456123');
    });
  });
});
