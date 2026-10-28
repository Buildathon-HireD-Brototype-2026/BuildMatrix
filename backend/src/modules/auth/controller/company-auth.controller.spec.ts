import { CompanyAuthController } from './auth.controller';
import { AuthService } from '../service/auth.service';
import { CompaniesService } from '../../companies/service/companies.service';
import { ReportsService } from '../../reports/service/reports.service';
import { SettingsService } from '../../settings/service/settings.service';

describe('CompanyAuthController - Dual-Mode Forgot and Reset Password', () => {
  let controller: CompanyAuthController;
  let mockAuthService: Partial<AuthService>;
  let mockCompaniesService: Partial<CompaniesService>;
  let mockReportsService: Partial<ReportsService>;
  let mockSettingsService: Partial<SettingsService>;

  beforeEach(() => {
    mockAuthService = {
      companyForgotPassword: jest.fn().mockResolvedValue({
        message: 'If an account exists for this email, you will receive an OTP or reset link.',
      }),
      companyResetPassword: jest.fn().mockResolvedValue({
        message: 'Password has been reset successfully. You can now log in with your new password.',
      }),
    };
    mockCompaniesService = {};
    mockReportsService = {};
    mockSettingsService = {
      getCompanyAuthSettings: jest.fn().mockResolvedValue({
        otpVerificationEnabled: true,
        demoOtp: '123456',
      }),
    };

    controller = new CompanyAuthController(
      mockAuthService as AuthService,
      mockCompaniesService as CompaniesService,
      mockReportsService as ReportsService,
      mockSettingsService as SettingsService,
    );
  });

  describe('getAuthSettings()', () => {
    it('should return bypass settings when OTP verification is disabled', async () => {
      (mockSettingsService.getCompanyAuthSettings as jest.Mock).mockResolvedValueOnce({
        otpVerificationEnabled: false,
        demoOtp: '123456',
      });

      const response = await controller.getAuthSettings();

      expect(response.success).toBe(true);
      expect(response.data).toEqual({
        otpVerificationEnabled: false,
        demoOtp: '123456',
        bypassMode: true,
        strictMode: false,
        bypass: true,
      });
    });

    it('should return strict settings when OTP verification is enabled', async () => {
      (mockSettingsService.getCompanyAuthSettings as jest.Mock).mockResolvedValueOnce({
        otpVerificationEnabled: true,
        demoOtp: '123456',
      });

      const response = await controller.getAuthSettings();

      expect(response.success).toBe(true);
      expect(response.data).toEqual({
        otpVerificationEnabled: true,
        demoOtp: '123456',
        bypassMode: false,
        strictMode: true,
        bypass: false,
      });
    });
  });

  describe('forgotPassword()', () => {
    it('should return bypass response when OTP verification is disabled in system settings', async () => {
      (mockSettingsService.getCompanyAuthSettings as jest.Mock).mockResolvedValueOnce({
        otpVerificationEnabled: false,
        demoOtp: '654321',
      });

      const response = await controller.forgotPassword({ email: 'partner@apexlogistics.com' });

      expect(response.success).toBe(true);
      expect(response.data).toEqual({
        message: 'OTP verification is bypassed by admin.',
        bypass: true,
        demoOtp: '654321',
        otpVerificationEnabled: false,
      });
      expect(mockAuthService.companyForgotPassword).not.toHaveBeenCalled();
    });

    it('should delegate to AuthService in strict mode when OTP verification is enabled', async () => {
      (mockSettingsService.getCompanyAuthSettings as jest.Mock).mockResolvedValueOnce({
        otpVerificationEnabled: true,
        demoOtp: '123456',
      });

      const response = await controller.forgotPassword({ email: 'partner@apexlogistics.com' });

      expect(response.success).toBe(true);
      expect(mockAuthService.companyForgotPassword).toHaveBeenCalledWith(
        { email: 'partner@apexlogistics.com' },
        { otpVerificationEnabled: true, demoOtp: '123456' },
      );
    });
  });

  describe('resetPassword()', () => {
    it('should query settings and delegate to AuthService in bypass mode', async () => {
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };
      (mockSettingsService.getCompanyAuthSettings as jest.Mock).mockResolvedValueOnce(settings);

      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      const response = await controller.resetPassword(dto);

      expect(response.success).toBe(true);
      expect(mockAuthService.companyResetPassword).toHaveBeenCalledWith(dto, settings);
    });

    it('should query settings and delegate to AuthService in strict mode', async () => {
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };
      (mockSettingsService.getCompanyAuthSettings as jest.Mock).mockResolvedValueOnce(settings);

      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '789123',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      const response = await controller.resetPassword(dto);

      expect(response.success).toBe(true);
      expect(mockAuthService.companyResetPassword).toHaveBeenCalledWith(dto, settings);
    });
  });
});
