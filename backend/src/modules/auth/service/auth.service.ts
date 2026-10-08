import { Injectable, UnauthorizedException, ConflictException, Logger, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../repository/auth.repository';
import { OtpsService } from '../../otps/service/otps.service';
import { MailService } from '../../../shared/mail/mail.service';
import {
  LoginDto,
  RegisterDto,
  AdminLoginDto,
  CompanyLoginDto,
  DriverLoginDto,
  DriverRegisterDto,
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

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly otpsService: OtpsService,
    private readonly mailService: MailService,
  ) {}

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

    // Hash refresh token using Argon2 & store in PostgreSQL
    const tokenHash = await PasswordUtil.hash(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.authRepository.createRefreshToken(user.id, tokenHash, expiresAt, ipAddress, userAgent);

    return { accessToken, refreshToken };
  }

  async loginAdmin(dto: AdminLoginDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user || user.role !== 'admin') {
      this.logger.warn(`[Authentication Failure] Admin login failed for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const isValid = await PasswordUtil.compare(dto.password, user.password_hash);
    if (!isValid) {
      this.logger.warn(`[Authentication Failure] Admin invalid password for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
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
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user || (user.role !== 'partner' && user.role !== 'admin')) {
      this.logger.warn(`[Authentication Failure] Company login failed for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const isValid = await PasswordUtil.compare(dto.password, user.password_hash);
    if (!isValid) {
      this.logger.warn(`[Authentication Failure] Company invalid password for email: ${dto.email}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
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
    const user = await this.authRepository.findByPhone(normalizedPhone);
    if (!user || user.role !== 'driver') {
      this.logger.warn(`[Authentication Failure] Driver login failed for phone: ${normalizedPhone}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_PHONE_CREDENTIALS,
      });
    }

    const isValid = await PasswordUtil.compare(dto.password, user.password_hash);
    if (!isValid) {
      this.logger.warn(`[Authentication Failure] Driver invalid password for phone: ${normalizedPhone}`);
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_PHONE_CREDENTIALS,
      });
    }

    const tokens = await this.generateTokens(user, ipAddress, userAgent);
    this.logger.log(`[Authentication Success] Driver ${user.phone} (ID: ${user.id}) logged in`);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.sanitizeUser(user),
    };
  }

<<<<<<< HEAD
  /**
   * Pre-flight check to verify that a phone number is not already registered as a driver.
   * Throws ConflictException if a user already exists with this phone number.
   */
  async validateDriverPhoneAvailable(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    const existingPhone = await this.authRepository.findByPhone(normalizedPhone);
    if (existingPhone) {
      this.logger.warn(`[Driver Phone Check] Phone already registered: ${normalizedPhone}`);
      throw new ConflictException({
        code: ERROR_CODES.DRIVER_PHONE_EXISTS,
=======
  async registerDriver(dto: DriverRegisterDto, ipAddress?: string, userAgent?: string): Promise<AuthResponse> {
    const normalizedPhone = dto.phone.trim();
    const normalizedName = dto.name.trim();
    const normalizedEmail = dto.email ? dto.email.trim().toLowerCase() : null;

    // Strict Mode: For drivers, the unique key is strictly the phone number, not email
    const existingPhone = await this.authRepository.findByPhone(normalizedPhone);
    if (existingPhone) {
      this.logger.warn(`[Driver Registration Failure] Phone already registered: ${normalizedPhone}`);
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)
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

    const hashedPassword = await PasswordUtil.hash(dto.password);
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

    const activeTokens = await this.authRepository.findActiveRefreshTokensByUser(userId);
    let matchedTokenRecord: any = null;

    for (const tokenRecord of activeTokens) {
      const isMatch = await PasswordUtil.compare(providedRefreshToken, tokenRecord.token_hash);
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

  async companyForgotPassword(dto: CompanyForgotPasswordDto): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.authRepository.findByEmail(email);

    if (user) {
      const { otpCode } = await this.otpsService.sendEmailOtp(email, 'company_password_reset');
      await this.mailService.sendPasswordResetOtp(email, otpCode, user.name);
      this.logger.log(`[Forgot Password] OTP generated & sent for company user: ${email}`);
    } else {
      this.logger.warn(`[Forgot Password] Requested for non-existing email: ${email}`);
    }

    return {
      message: 'If an account with this email exists, an OTP code has been sent.',
    };
  }

  async companyResetPassword(dto: CompanyResetPasswordDto): Promise<{ message: string }> {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException({
        code: 'PASSWORDS_DO_NOT_MATCH',
        message: 'New password and confirm password do not match',
      });
    }

    const email = dto.email.trim().toLowerCase();
    const user = await this.authRepository.findByEmail(email);

    if (!user) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'Invalid email address or user not found',
      });
    }

    // Verify OTP for company password reset
    await this.otpsService.verifyEmailOtp(email, dto.otp, 'company_password_reset');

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
}
