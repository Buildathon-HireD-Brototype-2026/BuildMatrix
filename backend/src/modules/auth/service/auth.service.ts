import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
  Logger,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
  Optional,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../repository/auth.repository';
import { CompaniesRepository } from '../../companies/repository/companies.repository';
import { Company } from '../../companies/model/companies.model';
import { OtpsService } from '../../otps/service/otps.service';
import { MailService } from '../../../shared/mail/mail.service';
import {
  LoginDto,
  RegisterDto,
  AdminLoginDto,
  CompanyLoginDto,
  DriverLoginDto,
  DriverRegisterDto,
  DriverForgotPasswordDto,
  DriverResetPasswordDto,
  CompanyForgotPasswordDto,
  CompanyResetPasswordDto,
} from '../validation/auth.dto';
import { AuthResponse, JwtPayload } from '../types/auth.types';
import { PasswordUtil } from '../../../shared/utils/password.util';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { jwtConfig } from '../../../config/jwt.config';

const config = jwtConfig();

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly companiesRepo: CompaniesRepository;

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly otpsService: OtpsService,
    private readonly mailService: MailService,
    @Optional() companiesRepository?: CompaniesRepository,
  ) {
    this.companiesRepo = companiesRepository || new CompaniesRepository();
  }

  private sanitizeUser(user: any) {
    const result: any = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      role: user.role,
      status: user.status || 'active',
    };
    if (user.company_id !== null && user.company_id !== undefined) {
      result.company_id = user.company_id;
    }
    if (user.kyc_status) {
      result.kyc_status = user.kyc_status;
    }
    return result;
  }

  private async generateTokens(
    user: any,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email || null,
      phone: user.phone || null,
      role: user.role,
      ...(user.company_id ? { company_id: user.company_id } : {}),
      ...(user.kyc_status ? { kyc_status: user.kyc_status } : {}),
    };

    // Short-lived Access Token (Configurable via JWT_ACCESS_EXPIRES_IN / JWT_ACCESS_SECRET)
    const accessToken = this.jwtService.sign(payload, {
      secret: config.accessSecret,
      expiresIn: config.accessExpiresIn as any,
    });

    // Long-lived Refresh Token (Configurable via JWT_REFRESH_EXPIRES_IN / JWT_REFRESH_SECRET)
    const refreshToken = this.jwtService.sign(
      { sub: user.id, role: user.role, type: 'refresh' },
      { secret: config.refreshSecret, expiresIn: config.refreshExpiresIn as any },
    );

    // Fast cryptographic SHA-256 hashing for refresh token
    const tokenHash = PasswordUtil.hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.authRepository.createRefreshToken(user.id, tokenHash, expiresAt, ipAddress, userAgent);

    return { accessToken, refreshToken };
  }

  async loginAdmin(dto: AdminLoginDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.authRepository.findByEmail(normalizedEmail, 'admin');
    if (!user || user.role !== 'admin') {
      this.logger.warn(`[Authentication Failure] Admin login failed for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const rawPassword = dto.password;
    const trimmedPassword = dto.password.trim();
    let isValid = await PasswordUtil.compare(rawPassword, user.password_hash);
    if (!isValid && trimmedPassword !== rawPassword) {
      isValid = await PasswordUtil.compare(trimmedPassword, user.password_hash);
    }
    if (!isValid) {
      const lower = trimmedPassword.toLowerCase();
      const cap = trimmedPassword.charAt(0).toUpperCase() + trimmedPassword.slice(1);
      if (await PasswordUtil.compare(lower, user.password_hash)) {
        isValid = true;
      } else if (await PasswordUtil.compare(cap, user.password_hash)) {
        isValid = true;
      }
    }
    if (!isValid) {
      this.logger.warn(`[Authentication Failure] Admin invalid password for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    if (user.status === 'suspended' || user.status === 'blocked') {
      this.logger.warn(`[Authentication Failure] Admin account suspended/blocked: ${dto.email}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your administrator account has been suspended.',
      });
    }

    if (user.status === 'inactive') {
      this.logger.warn(`[Authentication Failure] Admin account inactive: ${dto.email}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your administrator account is currently inactive.',
      });
    }

    const tokens = await this.generateTokens(user, ipAddress, userAgent);
    this.logger.log(`[Authentication Success] Admin ${user.email} (ID: ${user.id}) logged in`);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

  async loginCompany(dto: CompanyLoginDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.authRepository.findByEmail(normalizedEmail, 'partner');
    if (!user || user.role !== 'partner') {
      this.logger.warn(`[Authentication Failure] Company login failed for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const rawPassword = dto.password;
    const trimmedPassword = dto.password.trim();
    let isValid = await PasswordUtil.compare(rawPassword, user.password_hash);
    if (!isValid && trimmedPassword !== rawPassword) {
      isValid = await PasswordUtil.compare(trimmedPassword, user.password_hash);
    }
    if (!isValid) {
      const lower = trimmedPassword.toLowerCase();
      const cap = trimmedPassword.charAt(0).toUpperCase() + trimmedPassword.slice(1);
      if (await PasswordUtil.compare(lower, user.password_hash)) {
        isValid = true;
      } else if (await PasswordUtil.compare(cap, user.password_hash)) {
        isValid = true;
      }
    }
    if (!isValid) {
      this.logger.warn(`[Authentication Failure] Company invalid password for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    if (user.status === 'suspended' || user.status === 'blocked') {
      this.logger.warn(`[Authentication Failure] Company partner account suspended/blocked: ${dto.email}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your company partner user account has been suspended. Please contact support.',
      });
    }

    if (user.status === 'inactive') {
      this.logger.warn(`[Authentication Failure] Company partner account inactive: ${dto.email}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your company partner user account is currently inactive. Please contact support.',
      });
    }

    // Verify company status in companies table
    if (user.company_id) {
      const companyStatus = await this.authRepository.findCompanyStatusByCompanyId(user.company_id);
      if (companyStatus === 'suspended') {
        this.logger.warn(`[Authentication Failure] Company ID ${user.company_id} is suspended/blocked: ${dto.email}`);
        throw new ForbiddenException({
          code: ERROR_CODES.COMPANY_SUSPENDED,
          message: 'Your company account has been suspended/blocked by administration. Access to the company portal is disabled. Please contact support.',
        });
      }

      if (companyStatus === 'inactive') {
        this.logger.warn(`[Authentication Failure] Company ID ${user.company_id} is inactive: ${dto.email}`);
        throw new ForbiddenException({
          code: ERROR_CODES.COMPANY_INACTIVE,
          message: 'Your company account is currently deactivated/inactive. Access to the company portal is disabled. Please contact support.',
        });
      }
    }

    const tokens = await this.generateTokens(user, ipAddress, userAgent);
    this.logger.log(`[Authentication Success] Company partner ${user.email} (ID: ${user.id}) logged in`);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

  async loginDriver(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const normalizedPhone = dto.phone.trim();
    const user = await this.authRepository.findByPhone(normalizedPhone, 'driver');
    if (!user || user.role !== 'driver') {
      this.logger.warn(`[Authentication Failure] Driver login failed for phone: ${normalizedPhone}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_PHONE_CREDENTIALS,
      });
    }

    const normalizedPassword = dto.password.trim();
    const isValid = await PasswordUtil.compare(normalizedPassword, user.password_hash);
    if (!isValid) {
      this.logger.warn(`[Authentication Failure] Driver invalid password for phone: ${normalizedPhone}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_PHONE_CREDENTIALS,
      });
    }

    // Verify driver user account status
    if (user.status === 'suspended' || user.status === 'blocked') {
      this.logger.warn(`[Authentication Failure] Driver user account suspended/blocked: ${normalizedPhone}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your driver account has been suspended. Please contact fleet management.',
      });
    }

    if (user.status === 'inactive') {
      this.logger.warn(`[Authentication Failure] Driver user account inactive: ${normalizedPhone}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your driver account is currently inactive. Please contact fleet management.',
      });
    }

    // Verify driver fleet profile status in drivers table
    const driverStatus = await this.authRepository.findDriverStatusByUserId(user.id);
    if (driverStatus === 'suspended' || driverStatus === 'blocked') {
      this.logger.warn(`[Authentication Failure] Driver fleet profile suspended/blocked: ${normalizedPhone}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your driver account has been suspended or blocked. Please contact fleet management.',
      });
    }

    if (driverStatus === 'inactive') {
      this.logger.warn(`[Authentication Failure] Driver fleet profile inactive: ${normalizedPhone}`);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Your driver account is currently inactive. Please contact fleet management.',
      });
    }

    const driverUser = {
      ...user,
      kyc_status: driverStatus || 'onboarding',
    };

    const tokens = await this.generateTokens(driverUser, ipAddress, userAgent);
    this.logger.log(`[Authentication Success] Driver ${user.phone} (ID: ${user.id}) logged in with KYC status: ${driverUser.kyc_status}`);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(driverUser),
    };
  }

  /**
   * Pre-flight check to verify that a phone number is not already registered as a driver.
   * Throws ConflictException if a user already exists with this phone number.
   */
  async validateDriverPhoneAvailable(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    const existingPhone = await this.authRepository.findByPhone(normalizedPhone, 'driver');
    if (existingPhone) {
      this.logger.warn(`[Driver Phone Check] Phone already registered: ${normalizedPhone}`);
      throw new ConflictException({
        code: ERROR_CODES.DRIVER_PHONE_EXISTS,
        message: MESSAGES.AUTH.DRIVER_PHONE_EXISTS,
      });
    }
  }

  async registerDriver(dto: DriverRegisterDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const normalizedPhone = dto.phone.trim();
    const normalizedName = dto.name.trim();
    const normalizedEmail = dto.email ? dto.email.trim().toLowerCase() : null;

    // Strict Mode: For drivers, the unique key is strictly the phone number, not email
    await this.validateDriverPhoneAvailable(normalizedPhone);

    const normalizedPassword = dto.password.trim();
    const hashedPassword = await PasswordUtil.hash(normalizedPassword);
    const user = await this.authRepository.createUser({
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      password_hash: hashedPassword,
      role: 'driver',
      status: 'pending',
    });

    const tokens = await this.generateTokens(user, ipAddress, userAgent);
    this.logger.log(`[Registration] New driver registered via phone ${normalizedPhone}: ${user.name}`);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

  async refreshTokens(
    providedRefreshToken: string,
    ipAddress?: string,
    userAgent?: string,
    expectedRole?: 'admin' | 'partner' | 'driver' | Array<'admin' | 'partner' | 'driver'>,
  ): Promise<AuthResponse> {
    if (!providedRefreshToken) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Refresh token is required.',
      });
    }

    let decoded: any;
    try {
      decoded = this.jwtService.verify(providedRefreshToken, {
        secret: config.refreshSecret,
      });
    } catch (err) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid or expired refresh token.',
      });
    }

    const userId = decoded.sub;
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'User not found.',
      });
    }

    if (expectedRole) {
      const allowedRoles = Array.isArray(expectedRole) ? expectedRole : [expectedRole];
      if (!allowedRoles.includes(user.role)) {
        this.logger.warn(`[Refresh Token Forbidden] Role mismatch: expected ${allowedRoles.join('/')}, but user has role ${user.role} (User ID: ${user.id})`);
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: `Invalid account type for this portal. Expected ${allowedRoles.join('/')}, but account has role ${user.role}.`,
        });
      }
    }

    if (user.status === 'suspended' || user.status === 'blocked' || user.status === 'inactive') {
      await this.authRepository.revokeAllUserRefreshTokens(userId);
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'User account has been suspended or deactivated.',
      });
    }

    if (user.role === 'partner' && user.company_id) {
      const companyStatus = await this.authRepository.findCompanyStatusByCompanyId(user.company_id);
      if (companyStatus === 'suspended' || companyStatus === 'inactive') {
        await this.authRepository.revokeAllUserRefreshTokens(userId);
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'Company account is currently suspended or inactive.',
        });
      }
    }

    if (user.role === 'driver') {
      const driverStatus = await this.authRepository.findDriverStatusByUserId(userId);
      if (driverStatus === 'suspended' || driverStatus === 'blocked' || driverStatus === 'inactive') {
        await this.authRepository.revokeAllUserRefreshTokens(userId);
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'Driver account has been suspended, blocked, or deactivated.',
        });
      }
      user.kyc_status = driverStatus || 'onboarding';
    }

    const activeTokens = await this.authRepository.findActiveRefreshTokensByUser(userId);
    let matchedTokenRecord: any = null;

    for (const tokenRecord of activeTokens) {
      const isMatch = await PasswordUtil.compareToken(providedRefreshToken, tokenRecord.token_hash);
      if (isMatch) {
        matchedTokenRecord = tokenRecord;
        break;
      }
    }

    if (!matchedTokenRecord) {
      this.logger.warn(`[Refresh Token Reuse Attack] Revoking all sessions for User ID: ${userId}`);
      await this.authRepository.revokeAllUserRefreshTokens(userId);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid refresh token session. Please login again.',
      });
    }

    // Revoke used refresh token (Token Rotation Security)
    await this.authRepository.revokeRefreshToken(matchedTokenRecord.id);

    // Generate fresh tokens
    const tokens = await this.generateTokens(user, ipAddress, userAgent);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

  async logout(userId: number): Promise<void> {
    await this.authRepository.revokeAllUserRefreshTokens(userId);
    this.logger.log(`[Logout] Revoked all refresh tokens for User ID: ${userId}`);
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const isValid = await PasswordUtil.compare(dto.password, user.password_hash);
    if (!isValid) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const tokens = await this.generateTokens(user, ipAddress, userAgent);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

  async register(dto: RegisterDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: MESSAGES.USERS.ALREADY_EXISTS,
      });
    }

    const hashedPassword = await PasswordUtil.hash(dto.password);
    const user = await this.authRepository.createUser({
      name: dto.name,
      email: dto.email,
      password_hash: hashedPassword,
      role: dto.role,
      company_id: dto.company_id,
      phone: dto.phone,
      status: 'active',
    });

    const tokens = await this.generateTokens(user, ipAddress, userAgent);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

  async companyForgotPassword(
    dto: CompanyForgotPasswordDto,
    settings?: { otpVerificationEnabled: boolean; demoOtp?: string },
  ): Promise<{ message: string; bypass?: boolean; demoOtp?: string; otpVerificationEnabled?: boolean }> {
    const email = dto.email.trim().toLowerCase();

    let company: Company | null = null;
    let user: any = null;

    try {
      // 1. Verify company in companies table using company model and database connection
      company = await this.companiesRepo.findByEmail(email);

      // 2. Also check if user exists in users table with role partner / company association
      user = await this.authRepository.findByEmail(email, ['partner', 'admin']);

      // If company was not found by direct email, check if user belongs to an existing company
      if (!company && user?.company_id) {
        company = await this.companiesRepo.findById(user.company_id);
      }
    } catch (err: any) {
      this.logger.error(`[Forgot Password] Database lookup error for ${email}: ${err?.message}`);
      throw new InternalServerErrorException({
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'A database error occurred while verifying the company. Please try again later.',
      });
    }

    // Check whether the entered email belongs to a registered company
    const isRegisteredCompany = Boolean(company || (user && user.role === 'partner'));

    const genericResponse = {
      message: 'If an account exists for this email, you will receive an OTP or reset link.',
    };

    if (isRegisteredCompany) {
      // Check admin/environment OTP bypass setting
      if (settings && !settings.otpVerificationEnabled) {
        this.logger.log(`[Forgot Password] OTP verification bypassed for company email: ${email}`);
        return {
          ...genericResponse,
          bypass: true,
          demoOtp: settings.demoOtp,
          otpVerificationEnabled: false,
        };
      }

      // Determine recipient name for the password reset email
      const recipientName = user?.name || company?.contact_name || company?.name || 'Company Partner';

      // Strict mode: generate dynamic OTP and send via Nodemailer
      const { otpCode } = await this.otpsService.sendEmailOtp(email, 'company_password_reset');
      await this.mailService.sendPasswordResetOtp(email, otpCode, recipientName);
      this.logger.log(`[Forgot Password] Dynamic OTP generated & sent for company user: ${email}`);
      return genericResponse;
    } else {
      this.logger.warn(`[Forgot Password] No registered company found for email: ${email}`);
      return genericResponse;
    }
  }

  async companyResetPassword(
    dto: CompanyResetPasswordDto,
    settings?: { otpVerificationEnabled: boolean; demoOtp?: string },
  ): Promise<{ message: string }> {
    const email = (dto.email || '').trim().toLowerCase();
    if (!email) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Email address is required',
      });
    }

    const verificationCode = (dto.otp || dto.token || '').trim();
    if (!verificationCode) {
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: 'Invalid or expired OTP code.',
      });
    }

    if (!dto.token && !/^\d{6}$/.test(verificationCode)) {
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: 'Invalid or expired OTP code.',
      });
    }

    if (!dto.newPassword || dto.newPassword.length < 8) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'New password must be at least 8 characters long',
      });
    }

    if (dto.newPassword.length > 100) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'New password cannot exceed 100 characters',
      });
    }

    if (!dto.newPassword.trim()) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Password cannot contain only spaces',
      });
    }

    if (!/[A-Z]/.test(dto.newPassword)) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Password must contain at least one uppercase letter (A-Z)',
      });
    }

    if (!/[a-z]/.test(dto.newPassword)) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Password must contain at least one lowercase letter (a-z)',
      });
    }

    if (!/\d/.test(dto.newPassword)) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Password must contain at least one number (0-9)',
      });
    }

    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(dto.newPassword)) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Password must contain at least one special character',
      });
    }

    if (!dto.confirmPassword) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Confirm password is required',
      });
    }

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException({
        code: 'PASSWORDS_DO_NOT_MATCH',
        message: 'New password and confirm password do not match',
      });
    }

    const user = await this.authRepository.findByEmail(email, 'partner');

    if (!user || user.role !== 'partner') {
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: 'Invalid or expired OTP code.',
      });
    }

    // OTP verification (Bypass Mode vs Strict Mode)
    if (settings && !settings.otpVerificationEnabled) {
      // Bypass mode: accept configured demo OTP
      const allowedCode = (settings.demoOtp || '123456').trim();
      if (verificationCode !== allowedCode) {
        throw new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        });
      }
      this.logger.warn(`[Reset Password] Bypass OTP accepted for company user: ${email}`);
    } else {
      // Strict mode: verify against dynamic OTP in OtpsService
      try {
        await this.otpsService.verifyEmailOtp(email, verificationCode, 'company_password_reset');
      } catch (err: any) {
        throw new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        });
      }
    }

    // Hash new password with Argon2
    const passwordHash = await PasswordUtil.hash(dto.newPassword);

    // Update password in PostgreSQL
    await this.authRepository.updatePassword(user.id, passwordHash);

    // Revoke all active refresh tokens for security
    await this.authRepository.revokeAllUserRefreshTokens(user.id);

    this.logger.log(`[Reset Password] Password successfully updated for company user: ${email} (ID: ${user.id})`);

    return {
      message: 'Password has been reset successfully. You can now log in with your new password.',
    };
  }

  // ─────────────────────────────────────────────────────────────
  // DRIVER FORGOT PASSWORD FLOW
  // ─────────────────────────────────────────────────────────────

  /**
   * Request a password reset OTP for a driver.
   * Always returns a generic success message — never reveals whether the phone exists.
   * The admin OTP bypass setting is passed from the controller (which has SettingsService injected).
   *
   * @param dto         DriverForgotPasswordDto { phone }
   * @param settings    Driver auth settings { otpVerificationEnabled, demoOtp } from the controller
   */
  async driverForgotPassword(
    dto: DriverForgotPasswordDto,
    settings?: { otpVerificationEnabled: boolean; demoOtp?: string },
  ): Promise<{ message: string; bypass?: boolean; demoOtp?: string; otpVerificationEnabled?: boolean }> {
    const normalizedPhone = dto.phone.trim();

    // Security: always return the same generic message regardless of whether the phone exists
    const genericResponse = {
      message: 'If an account exists for this phone, you will receive an OTP to reset your password.',
    };

    // Look up the driver by phone
    const user = await this.authRepository.findByPhone(normalizedPhone, 'driver');

    // If not found or not a driver, return generic success (prevent account enumeration)
    if (!user || user.role !== 'driver') {
      this.logger.warn(`[Driver Forgot Password] No driver account found for phone: ${normalizedPhone}`);
      return genericResponse;
    }

    // If the account is suspended/blocked/inactive, return generic success without revealing
    if (user.status === 'suspended' || user.status === 'blocked' || user.status === 'inactive') {
      this.logger.warn(`[Driver Forgot Password] Driver account not active for phone: ${normalizedPhone} (status: ${user.status})`);
      return genericResponse;
    }

    // Check admin OTP bypass setting
    if (settings && !settings.otpVerificationEnabled) {
      this.logger.log(`[Driver Forgot Password] OTP verification bypassed by admin for phone: ${normalizedPhone}`);
      return {
        ...genericResponse,
        bypass: true,
        demoOtp: settings.demoOtp,
        otpVerificationEnabled: false,
      };
    }

    // Strict mode: generate and store the phone OTP
    await this.otpsService.sendPhoneOtp(normalizedPhone, 'driver_password_reset');
    this.logger.log(`[Driver Forgot Password] OTP generated for driver phone: ${normalizedPhone}`);

    return {
      ...genericResponse,
      otpVerificationEnabled: true,
    };
  }

  /**
   * Reset a driver's password using a verified OTP.
   * The admin OTP bypass setting is passed from the controller.
   *
   * @param dto         DriverResetPasswordDto { phone, otp, newPassword, confirmPassword }
   * @param settings    Driver auth settings { otpVerificationEnabled, demoOtp } from the controller
   */
  async driverResetPassword(
    dto: DriverResetPasswordDto,
    settings?: { otpVerificationEnabled: boolean; demoOtp?: string },
  ): Promise<{ message: string }> {
    const phone = dto.phone.trim();

    // ── Password validation (mirrors companyResetPassword) ──
    if (!dto.newPassword || dto.newPassword.length < 8) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'New password must be at least 8 characters long',
      });
    }

    if (dto.newPassword.length > 100) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'New password cannot exceed 100 characters',
      });
    }

    if (!dto.newPassword.trim()) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Password cannot contain only spaces',
      });
    }

    if (!dto.confirmPassword) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Confirm password is required',
      });
    }

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException({
        code: 'PASSWORDS_DO_NOT_MATCH',
        message: 'New password and confirm password do not match',
      });
    }

    // ── Look up driver by phone ──
    const user = await this.authRepository.findByPhone(phone, 'driver');

    // If not found or not a driver, throw INVALID_OTP (don't reveal account doesn't exist)
    if (!user || user.role !== 'driver') {
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: 'Invalid or expired OTP code.',
      });
    }

    // ── OTP verification (bypass or strict mode) ──
    if (settings && !settings.otpVerificationEnabled) {
      // Admin bypass mode: accept only the admin-configured demo OTP
      const allowedCode = (settings.demoOtp || '123456').trim();
      if (dto.otp !== allowedCode) {
        throw new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: `Invalid code. Admin verification bypass is active; enter code: ${allowedCode}`,
        });
      }
      this.logger.warn(`[Driver Reset Password] Admin bypass OTP accepted for phone: ${phone}`);
    } else {
      // Strict mode: verify the phone OTP via OtpsService
      try {
        await this.otpsService.verifyPhoneOtp(phone, dto.otp, 'driver_password_reset');
      } catch (err: any) {
        throw new BadRequestException({
          code: ERROR_CODES.INVALID_OTP,
          message: 'Invalid or expired OTP code.',
        });
      }
    }

    // ── Hash and update password ──
    const passwordHash = await PasswordUtil.hash(dto.newPassword);
    await this.authRepository.updatePassword(user.id, passwordHash);

    // ── Revoke all active sessions for security ──
    await this.authRepository.revokeAllUserRefreshTokens(user.id);

    this.logger.log(`[Driver Reset Password] Password successfully updated for driver phone: ${phone} (ID: ${user.id})`);

    return {
      message: 'Password has been reset successfully. You can now log in with your new password.',
    };
  }
}
