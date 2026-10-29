import { BadRequestException, ConflictException, UnauthorizedException, ForbiddenException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthRepository } from '../repository/auth.repository';
import { CompaniesRepository } from '../../companies/repository/companies.repository';
import { JwtService } from '@nestjs/jwt';
import { OtpsService } from '../../otps/service/otps.service';
import { MailService } from '../../../shared/mail/mail.service';
import { PasswordUtil } from '../../../shared/utils/password.util';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

describe('AuthService - Strict Uniqueness Validation', () => {
  let authService: AuthService;
  let mockAuthRepo: Partial<AuthRepository>;
  let mockCompaniesRepo: Partial<CompaniesRepository>;
  let mockJwtService: Partial<JwtService>;
  let mockOtpsService: Partial<OtpsService>;
  let mockMailService: Partial<MailService>;

  const mockDriver = {
    id: 10,
    name: 'Suresh Kumar',
    email: 'suresh@driver.com',
    phone: '9888877777',
    password_hash: 'hashed_pw',
    role: 'driver',
    status: 'pending',
  };

  const mockAdmin = {
    id: 1,
    name: 'Admin Verifier',
    email: 'admin@hired.com',
    phone: '9999911111',
    password_hash: 'hashed_pw',
    role: 'admin',
    status: 'active',
  };

  const mockPartner = {
    id: 2,
    name: 'Partner User',
    email: 'partner@apexlogistics.com',
    phone: '9876543210',
    password_hash: 'hashed_pw',
    role: 'partner',
    status: 'active',
    company_id: 1,
  };

  beforeEach(() => {
    mockAuthRepo = {
      findByPhone: jest.fn().mockImplementation((phone: string) => {
        const clean = phone.replace(/\D/g, '');
        if (clean.endsWith('9888877777')) return Promise.resolve(mockDriver as any);
        return Promise.resolve(null);
      }),
      findByEmail: jest.fn().mockImplementation((email: string) => {
        if (email.toLowerCase() === 'admin@hired.com') return Promise.resolve(mockAdmin as any);
        if (email.toLowerCase() === 'partner@apexlogistics.com') return Promise.resolve(mockPartner as any);
        return Promise.resolve(null);
      }),
      createUser: jest.fn().mockImplementation((data: any) => {
        return Promise.resolve({ id: 99, ...data });
      }),
      createRefreshToken: jest.fn().mockResolvedValue({ id: 1 }),
      findDriverStatusByUserId: jest.fn().mockResolvedValue('active'),
      findCompanyStatusByCompanyId: jest.fn().mockResolvedValue('active'),
      updatePassword: jest.fn().mockResolvedValue(true),
      revokeAllUserRefreshTokens: jest.fn().mockResolvedValue(true),
      findById: jest.fn().mockImplementation((id: number) => {
        if (id === 1) return Promise.resolve(mockAdmin as any);
        if (id === 2) return Promise.resolve(mockPartner as any);
        if (id === 3) return Promise.resolve(mockDriver as any);
        return Promise.resolve(null);
      }),
      findActiveRefreshTokensByUser: jest.fn().mockResolvedValue([{ id: 1, token_hash: 'hashed_token' }]),
      revokeRefreshToken: jest.fn().mockResolvedValue(true),
    };

    mockCompaniesRepo = {
      findByEmail: jest.fn().mockImplementation((email: string) => {
        if (email.toLowerCase() === 'partner@apexlogistics.com') {
          return Promise.resolve({
            id: 1,
            name: 'Apex Logistics Ltd',
            contact_name: 'John Doe',
            email: 'partner@apexlogistics.com',
            status: 'active',
          } as any);
        }
        return Promise.resolve(null);
      }),
      findById: jest.fn().mockImplementation((id: number) => {
        if (id === 1) {
          return Promise.resolve({
            id: 1,
            name: 'Apex Logistics Ltd',
            contact_name: 'John Doe',
            email: 'partner@apexlogistics.com',
            status: 'active',
          } as any);
        }
        return Promise.resolve(null);
      }),
    };

    mockJwtService = {
      sign: jest.fn().mockReturnValue('mock_jwt_token'),
      verify: jest.fn().mockImplementation((token: string) => {
        if (token === 'admin_refresh_token') return { sub: 1 };
        if (token === 'partner_refresh_token') return { sub: 2 };
        return { sub: 1 };
      }),
    };

    mockOtpsService = {
      sendPhoneOtp: jest.fn().mockResolvedValue({ otpCode: '123456' }),
      verifyPhoneOtp: jest.fn().mockResolvedValue(true),
      sendEmailOtp: jest.fn().mockResolvedValue({ otpCode: '654321' }),
      verifyEmailOtp: jest.fn().mockResolvedValue(true),
    };

    mockMailService = {
      sendPasswordResetOtp: jest.fn().mockResolvedValue(true),
    };

    authService = new AuthService(
      mockAuthRepo as AuthRepository,
      mockJwtService as JwtService,
      mockOtpsService as OtpsService,
      mockMailService as MailService,
      mockCompaniesRepo as CompaniesRepository,
    );
  });

  describe('Driver Registration (Unique key is Phone, not Email)', () => {
    it('should successfully register driver when phone is unique, even without an email', async () => {
      const dto = {
        name: 'New Driver',
        phone: '9777766666',
        password: 'Password@123',
      };

      const result = await authService.registerDriver(dto as any);
      expect(result.user.name).toBe('New Driver');
      expect(result.user.phone).toBe('9777766666');
      expect(result.accessToken).toBe('mock_jwt_token');
      expect(mockAuthRepo.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'New Driver',
          phone: '9777766666',
          email: null,
          role: 'driver',
        }),
      );
    });

    it('should successfully register driver with email when phone is unique', async () => {
      const dto = {
        name: 'New Driver With Email',
        email: 'newdriver@gmail.com',
        phone: '9777766666',
        password: 'Password@123',
      };

      const result = await authService.registerDriver(dto);
      expect(result.user.name).toBe('New Driver With Email');
      expect(result.user.email).toBe('newdriver@gmail.com');
      expect(mockAuthRepo.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'New Driver With Email',
          email: 'newdriver@gmail.com',
          phone: '9777766666',
        }),
      );
    });

    it('should trim password before hashing when registering driver', async () => {
      const hashSpy = jest.spyOn(PasswordUtil, 'hash');

      const dto = {
        name: 'Trimmed Driver',
        phone: '9444433333',
        password: '   Password@123   ',
      };

      await authService.registerDriver(dto as any);
      expect(hashSpy).toHaveBeenCalledWith('Password@123');
    });

    it('should throw ConflictException if driver phone number is already registered', async () => {
      const dto = {
        name: 'Duplicate Phone Driver',
        phone: '9888877777', // Matches mockDriver
        password: 'Password@123',
      };

      await expect(authService.registerDriver(dto as any)).rejects.toThrow(ConflictException);
      await expect(authService.registerDriver(dto as any)).rejects.toMatchObject({
        response: {
          code: ERROR_CODES.DRIVER_PHONE_EXISTS,
          message: MESSAGES.AUTH.DRIVER_PHONE_EXISTS,
        },
      });
    });

    it('should NOT block driver registration if another driver has used the same email (since phone is unique key)', async () => {
      // Mock findByEmail to return an existing record, but findByPhone to return null
      (mockAuthRepo.findByEmail as jest.Mock).mockResolvedValueOnce({
        id: 5,
        email: 'shared@family.com',
        role: 'driver',
      });

      const dto = {
        name: 'Sibling Driver',
        email: 'shared@family.com',
        phone: '9555544444', // Unique phone
        password: 'Password@123',
      };

      const result = await authService.registerDriver(dto);
      expect(result.user.phone).toBe('9555544444');
      expect(mockAuthRepo.createUser).toHaveBeenCalled();
    });

    it('should throw ConflictException during pre-flight phone validation if driver phone already exists', async () => {
      await expect(authService.validateDriverPhoneAvailable('9888877777')).rejects.toThrow(ConflictException);
      await expect(authService.validateDriverPhoneAvailable('9888877777')).rejects.toMatchObject({
        response: {
          code: ERROR_CODES.DRIVER_PHONE_EXISTS,
          message: MESSAGES.AUTH.DRIVER_PHONE_EXISTS,
        },
      });
    });

    it('should resolve without error during pre-flight phone validation if phone is not registered', async () => {
      await expect(authService.validateDriverPhoneAvailable('9777766666')).resolves.toBeUndefined();
    });
  });

  describe('Driver Login (via Phone Number)', () => {
    it('should fail if driver phone is not registered', async () => {
      const dto = {
        phone: '9111122222',
        password: 'password123',
      };

      await expect(authService.loginDriver(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('should succeed if driver phone and password match', async () => {
      jest.spyOn(PasswordUtil, 'compare').mockResolvedValueOnce(true);

      const dto = {
        phone: '9888877777',
        password: 'password123',
      };

      const result = await authService.loginDriver(dto);
      expect(result.user.phone).toBe('9888877777');
      expect(result.accessToken).toBe('mock_jwt_token');
    });

    it('should trim password before comparing during driver login', async () => {
      const compareSpy = jest.spyOn(PasswordUtil, 'compare').mockResolvedValueOnce(true);

      const dto = {
        phone: '9888877777',
        password: '   password123   ',
      };

      await authService.loginDriver(dto);
      expect(compareSpy).toHaveBeenCalledWith('password123', mockDriver.password_hash);
    });
  });

  describe('Admin Login (via Email)', () => {
    it('should fail if admin email is not found', async () => {
      const dto = {
        email: 'nonexistent@hired.com',
        password: 'password123',
      };

      await expect(authService.loginAdmin(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('should succeed if admin email and password match', async () => {
      jest.spyOn(PasswordUtil, 'compare').mockResolvedValueOnce(true);

      const dto = {
        email: 'admin@hired.com',
        password: 'password123',
      };

      const result = await authService.loginAdmin(dto);
      expect(result.user.email).toBe('admin@hired.com');
      expect(result.user.role).toBe('admin');
    });
  });

  describe('Company Login (via Email)', () => {
    it('should fail if company partner email is not found', async () => {
      const dto = {
        email: 'unknown@company.com',
        password: 'password123',
      };

      await expect(authService.loginCompany(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('should succeed if partner email and password match', async () => {
      jest.spyOn(PasswordUtil, 'compare').mockResolvedValueOnce(true);

      const dto = {
        email: 'partner@apexlogistics.com',
        password: 'password123',
      };

      const result = await authService.loginCompany(dto);
      expect(result.user.email).toBe('partner@apexlogistics.com');
      expect(result.user.role).toBe('partner');
    });
  });

  describe('Company Forgot Password Flow', () => {
    it('should successfully send reset instructions for a registered company email', async () => {
      const dto = { email: 'partner@apexlogistics.com' };

      const result = await authService.companyForgotPassword(dto as any);
      expect(result.message).toBe('If an account exists for this email, you will receive an OTP or reset link.');
      expect(mockOtpsService.sendEmailOtp).toHaveBeenCalledWith('partner@apexlogistics.com', 'company_password_reset');
      expect(mockMailService.sendPasswordResetOtp).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        '654321',
        'Partner User',
      );
    });

    it('should return generic success message and not send email if company email is not registered (prevent account enumeration)', async () => {
      const dto = { email: 'notregistered@unknowncompany.com' };

      const result = await authService.companyForgotPassword(dto as any);
      expect(result.message).toBe('If an account exists for this email, you will receive an OTP or reset link.');
      expect(mockOtpsService.sendEmailOtp).not.toHaveBeenCalled();
      expect(mockMailService.sendPasswordResetOtp).not.toHaveBeenCalled();
    });

    it('should return generic success message and not send email if entered email belongs to a driver (prevent account enumeration)', async () => {
      const dto = { email: 'driver1@hired.com' };

      const result = await authService.companyForgotPassword(dto as any);
      expect(result.message).toBe('If an account exists for this email, you will receive an OTP or reset link.');
      expect(mockOtpsService.sendEmailOtp).not.toHaveBeenCalled();
      expect(mockMailService.sendPasswordResetOtp).not.toHaveBeenCalled();
    });

    it('should handle database errors gracefully and throw InternalServerErrorException', async () => {
      (mockCompaniesRepo.findByEmail as jest.Mock).mockRejectedValueOnce(new Error('DB Connection Timeout'));

      const dto = { email: 'partner@apexlogistics.com' };

      await expect(authService.companyForgotPassword(dto as any)).rejects.toThrow(InternalServerErrorException);
      expect(mockOtpsService.sendEmailOtp).not.toHaveBeenCalled();
    });

    it('should return generic success and bypass metadata when OTP verification is disabled (bypass mode active)', async () => {
      const dto = { email: 'partner@apexlogistics.com' };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      const result = await authService.companyForgotPassword(dto as any, settings);
      expect(result.message).toBe('If an account exists for this email, you will receive an OTP or reset link.');
      expect(result.bypass).toBe(true);
      expect(result.demoOtp).toBe('123456');
      expect(result.otpVerificationEnabled).toBe(false);
      expect(mockOtpsService.sendEmailOtp).not.toHaveBeenCalled();
      expect(mockMailService.sendPasswordResetOtp).not.toHaveBeenCalled();
    });

    it('should return generic success and dispatch dynamic OTP via Nodemailer when in strict mode with settings', async () => {
      const dto = { email: 'partner@apexlogistics.com' };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      const result = await authService.companyForgotPassword(dto as any, settings);
      expect(result.message).toBe('If an account exists for this email, you will receive an OTP or reset link.');
      expect(result.otpVerificationEnabled).toBeUndefined();
      expect(result.bypass).toBeUndefined();
      expect(mockOtpsService.sendEmailOtp).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        'company_password_reset',
      );
      expect(mockMailService.sendPasswordResetOtp).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        '654321',
        'Partner User',
      );
    });

    it('should return generic success without bypass metadata when email is not registered in bypass mode (prevent enumeration)', async () => {
      const dto = { email: 'unregistered@company.com' };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      const result = await authService.companyForgotPassword(dto as any, settings);
      expect(result.message).toBe('If an account exists for this email, you will receive an OTP or reset link.');
      expect(result.bypass).toBeUndefined();
      expect(mockOtpsService.sendEmailOtp).not.toHaveBeenCalled();
      expect(mockMailService.sendPasswordResetOtp).not.toHaveBeenCalled();
    });
  });

  describe('Company Reset Password Flow', () => {
    it('should successfully reset password when valid OTP and registered user are provided', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      const result = await authService.companyResetPassword(dto as any);
      expect(result.message).toContain('Password has been reset successfully');
      expect(mockOtpsService.verifyEmailOtp).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        '123456',
        'company_password_reset',
      );
      expect(mockAuthRepo.updatePassword).toHaveBeenCalled();
      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith(mockPartner.id);
    });

    it('should successfully reset password with demo OTP when bypass mode is active', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      const result = await authService.companyResetPassword(dto as any, settings);
      expect(result.message).toContain('Password has been reset successfully');
      // OtpsService DB verification must be bypassed in bypass mode
      expect(mockOtpsService.verifyEmailOtp).not.toHaveBeenCalled();
      expect(mockAuthRepo.updatePassword).toHaveBeenCalled();
      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith(mockPartner.id);
    });

    it('should throw INVALID_OTP when code does not match configured demo OTP in bypass mode', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '999999',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      await expect(authService.companyResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should accept custom configured demo OTP in bypass mode and reject previous default code', async () => {
      const dtoWrong = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const dtoCorrect = {
        email: 'partner@apexlogistics.com',
        otp: '852963',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '852963' };

      // Old code 123456 should now be rejected
      await expect(authService.companyResetPassword(dtoWrong as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        }),
      );

      // Custom configured demo OTP 852963 should be accepted
      const result = await authService.companyResetPassword(dtoCorrect as any, settings);
      expect(result.message).toContain('Password has been reset successfully');
    });

    it('should return Invalid or expired OTP code when user does not exist to prevent account enumeration', async () => {
      const dto = {
        email: 'nonexistent@unknown.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: 'INVALID_OTP',
          message: 'Invalid or expired OTP code.',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should return Invalid or expired OTP code when entered email belongs to a driver', async () => {
      (mockAuthRepo.findByEmail as jest.Mock).mockResolvedValueOnce(mockDriver);

      const dto = {
        email: 'driver1@hired.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: 'INVALID_OTP',
          message: 'Invalid or expired OTP code.',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should return unified Invalid or expired OTP code error when OTP verification fails', async () => {
      (mockAuthRepo.findByEmail as jest.Mock).mockResolvedValueOnce(mockPartner);
      (mockOtpsService.verifyEmailOtp as jest.Mock).mockRejectedValueOnce(
        new BadRequestException({ code: 'INVALID_OTP', message: 'Invalid OTP code' }),
      );

      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '999999',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: 'INVALID_OTP',
          message: 'Invalid or expired OTP code.',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when new and confirm passwords do not match', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'PasswordOne123!',
        confirmPassword: 'PasswordTwo456!',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: 'PASSWORDS_DO_NOT_MATCH',
          message: 'New password and confirm password do not match',
        }),
      );
    });

    it('should throw Invalid or expired OTP code when verification code is missing', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '',
        token: '',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: 'INVALID_OTP',
          message: 'Invalid or expired OTP code.',
        }),
      );
    });

    it('should throw BadRequestException when email is missing', async () => {
      const dto = {
        email: '',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Email address is required',
        }),
      );
    });

    it('should throw BadRequestException when new password is shorter than 8 characters', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'short',
        confirmPassword: 'short',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'New password must be at least 8 characters long',
        }),
      );
    });

    it('should throw BadRequestException when new password exceeds 100 characters', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'A'.repeat(101),
        confirmPassword: 'A'.repeat(101),
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'New password cannot exceed 100 characters',
        }),
      );
    });

    it('should throw BadRequestException when new password contains only whitespace', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: '        ',
        confirmPassword: '        ',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Password cannot contain only spaces',
        }),
      );
    });

    it('should throw BadRequestException when confirm password is empty', async () => {
      const dto = {
        email: 'partner@apexlogistics.com',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: '',
      };

      await expect(authService.companyResetPassword(dto as any)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Confirm password is required',
        }),
      );
    });
  });

  describe('Driver Forgot Password Flow', () => {
    it('should return generic success and generate OTP for a registered active driver in strict mode', async () => {
      const dto = { phone: '9888877777' };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      const result = await authService.driverForgotPassword(dto as any, settings);
      expect(result.message).toContain('If an account exists for this phone');
      expect(result.otpVerificationEnabled).toBe(true);
      expect(mockOtpsService.sendPhoneOtp).toHaveBeenCalledWith('9888877777', 'driver_password_reset');
    });

    it('should return generic success and bypass info when OTP verification is disabled by admin', async () => {
      const dto = { phone: '9888877777' };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      const result = await authService.driverForgotPassword(dto as any, settings);
      expect(result.message).toContain('If an account exists for this phone');
      expect(result.bypass).toBe(true);
      expect(result.demoOtp).toBe('123456');
      expect(result.otpVerificationEnabled).toBe(false);
      expect(mockOtpsService.sendPhoneOtp).not.toHaveBeenCalledWith('9888877777', 'driver_password_reset');
    });

    it('should return generic success without generating OTP when phone is not registered (prevent enumeration)', async () => {
      const dto = { phone: '9111122222' };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      const result = await authService.driverForgotPassword(dto as any, settings);
      expect(result.message).toContain('If an account exists for this phone');
      // OTP should NOT have been generated for an unregistered phone
      expect(mockOtpsService.sendPhoneOtp).not.toHaveBeenCalledWith('9111122222', 'driver_password_reset');
    });

    it('should return generic success when driver account is suspended (prevent enumeration)', async () => {
      (mockAuthRepo.findByPhone as jest.Mock).mockResolvedValueOnce({
        ...mockDriver,
        status: 'suspended',
      });

      const dto = { phone: '9888877777' };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      const result = await authService.driverForgotPassword(dto as any, settings);
      expect(result.message).toContain('If an account exists for this phone');
      expect(mockOtpsService.sendPhoneOtp).not.toHaveBeenCalledWith('9888877777', 'driver_password_reset');
    });

    it('should return generic success when phone belongs to a non-driver user (prevent enumeration)', async () => {
      (mockAuthRepo.findByPhone as jest.Mock).mockResolvedValueOnce({ ...mockAdmin, phone: '9888877777' });

      const dto = { phone: '9888877777' };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      const result = await authService.driverForgotPassword(dto as any, settings);
      expect(result.message).toContain('If an account exists for this phone');
      expect(mockOtpsService.sendPhoneOtp).not.toHaveBeenCalled();
    });
  });

  describe('Driver Reset Password Flow', () => {
    it('should successfully reset password with a valid OTP in strict mode', async () => {
      const hashSpy = jest.spyOn(PasswordUtil, 'hash').mockResolvedValueOnce('new_hashed_pw');

      const dto = {
        phone: '9888877777',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      const result = await authService.driverResetPassword(dto as any, settings);
      expect(result.message).toContain('Password has been reset successfully');
      expect(mockOtpsService.verifyPhoneOtp).toHaveBeenCalledWith('9888877777', '123456', 'driver_password_reset');
      expect(hashSpy).toHaveBeenCalledWith('NewPassword123!');
      expect(mockAuthRepo.updatePassword).toHaveBeenCalledWith(mockDriver.id, 'new_hashed_pw');
      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith(mockDriver.id);
    });

    it('should successfully reset password with demo OTP when bypass mode is active', async () => {
      const dto = {
        phone: '9888877777',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      const result = await authService.driverResetPassword(dto as any, settings);
      expect(result.message).toContain('Password has been reset successfully');
      // Should NOT call verifyPhoneOtp in bypass mode
      expect(mockOtpsService.verifyPhoneOtp).not.toHaveBeenCalledWith('9888877777', '123456', 'driver_password_reset');
      expect(mockAuthRepo.updatePassword).toHaveBeenCalled();
      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith(mockDriver.id);
    });

    it('should throw INVALID_OTP when bypass code does not match in bypass mode', async () => {
      const dto = {
        phone: '9888877777',
        otp: '999999',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '123456' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid code. Admin verification bypass is active; enter code: 123456',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should reject the old default 123456 when admin has changed the bypass code to a different value', async () => {
      // Admin changed demo OTP from 123456 → 123457
      // The old hardcoded fallback would accept 123456 anyway — this test guards against regression
      const dto = {
        phone: '9888877777',
        otp: '123456', // old default — should now be rejected
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '123457' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid code. Admin verification bypass is active; enter code: 123457',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should accept the admin-configured 123457 when bypass code was changed from the default', async () => {
      const dto = {
        phone: '9888877777',
        otp: '123457', // new admin-configured code
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: false, demoOtp: '123457' };

      const result = await authService.driverResetPassword(dto as any, settings);
      expect(result.message).toContain('Password has been reset successfully');
      expect(mockAuthRepo.updatePassword).toHaveBeenCalled();
    });

    it('should throw INVALID_OTP when OTP verification fails in strict mode', async () => {
      (mockOtpsService.verifyPhoneOtp as jest.Mock).mockRejectedValueOnce(
        new BadRequestException({ code: 'INVALID_OTP', message: 'Invalid OTP code' }),
      );

      const dto = {
        phone: '9888877777',
        otp: '999999',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should throw INVALID_OTP when phone is not registered (prevent enumeration)', async () => {
      const dto = {
        phone: '9111122222',
        otp: '123456',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        }),
      );
      expect(mockAuthRepo.updatePassword).not.toHaveBeenCalled();
    });

    it('should throw PASSWORDS_DO_NOT_MATCH when newPassword and confirmPassword differ', async () => {
      const dto = {
        phone: '9888877777',
        otp: '123456',
        newPassword: 'PasswordOne123!',
        confirmPassword: 'PasswordTwo456!',
      };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: 'PASSWORDS_DO_NOT_MATCH',
          message: 'New password and confirm password do not match',
        }),
      );
    });

    it('should throw VALIDATION_ERROR when new password is shorter than 8 characters', async () => {
      const dto = {
        phone: '9888877777',
        otp: '123456',
        newPassword: 'short',
        confirmPassword: 'short',
      };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'New password must be at least 8 characters long',
        }),
      );
    });

    it('should throw VALIDATION_ERROR when password contains only spaces', async () => {
      const dto = {
        phone: '9888877777',
        otp: '123456',
        newPassword: '        ',
        confirmPassword: '        ',
      };
      const settings = { otpVerificationEnabled: true, demoOtp: '123456' };

      await expect(authService.driverResetPassword(dto as any, settings)).rejects.toThrow(
        new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Password cannot contain only spaces',
        }),
      );
    });
  describe('Refresh Tokens & Multi-Portal Role Isolation', () => {
    beforeEach(() => {
      jest.spyOn(PasswordUtil, 'compareToken').mockResolvedValue(true);
    });

    it('should refresh admin token successfully when expectedRole is admin', async () => {
      const result = await authService.refreshTokens('admin_refresh_token', '127.0.0.1', 'test-agent', 'admin');
      expect(result.user.role).toBe('admin');
      expect(result.user.email).toBe('admin@hired.com');
      expect(result.accessToken).toBe('mock_jwt_token');
    });

    it('should reject admin token refresh if expectedRole is partner (prevents admin auto-login in company portal)', async () => {
      await expect(
        authService.refreshTokens('admin_refresh_token', '127.0.0.1', 'test-agent', 'partner')
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject partner token refresh if expectedRole is admin (prevents partner auto-login in admin portal)', async () => {
      await expect(
        authService.refreshTokens('partner_refresh_token', '127.0.0.1', 'test-agent', 'admin')
      ).rejects.toThrow(ForbiddenException);
    });

    it('should refresh partner token successfully when expectedRole is partner', async () => {
      const result = await authService.refreshTokens('partner_refresh_token', '127.0.0.1', 'test-agent', 'partner');
      expect(result.user.role).toBe('partner');
      expect(result.user.email).toBe('partner@apexlogistics.com');
      expect(result.accessToken).toBe('mock_jwt_token');
    });
  });

  });
});