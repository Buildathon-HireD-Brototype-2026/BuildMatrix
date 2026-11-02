import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
  Res,
  Query,
  BadRequestException,
  ForbiddenException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../service/auth.service';
import { CompaniesService } from '../../companies/service/companies.service';
import { ReportsService } from '../../reports/service/reports.service';
import { OtpsService } from '../../otps/service/otps.service';
import { DriversService } from '../../drivers/service/drivers.service';
import { SettingsService } from '../../settings/service/settings.service';
import {
  AdminLoginDto,
  CompanyLoginDto,
  DriverLoginDto,
  DriverRegisterDto,
  DriverSendOtpDto,
  DriverVerifyOtpDto,
  DriverForgotPasswordDto,
  DriverResetPasswordDto,
  RefreshTokenDto,
  CompanyForgotPasswordDto,
  CompanyResetPasswordDto,
} from '../validation/auth.dto';
import { UpdateDriverProfileDto } from '../../drivers/validation/drivers.dto';
import { CreateCompanyDto, UpdateCompanyDto, UploadCompanyDocumentDto } from '../../companies/validation/companies.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { AUTH_ROUTES } from '../routes/auth.routes';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { CookieUtil } from '../../../shared/utils/cookie.util';
import { MAX_FILE_SIZE, ALLOWED_MIME_TYPES } from '../../../config/upload.config';
import { isDangerousExtension, isAllowedExtension } from '../../../shared/utils/file-validation.util';

// Multer configuration: store to temp directory with safe UUID names
const multerOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const tmpDir = path.resolve(process.cwd(), 'uploads', 'tmp');
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      cb(null, tmpDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (_req: any, file: any, cb: any) => {
    if (isDangerousExtension(file.originalname)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.DANGEROUS_FILE,
          message: MESSAGES.DRIVERS.DANGEROUS_FILE_DETECTED,
        }),
        false,
      );
    }

    if (!isAllowedExtension(file.originalname)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
          message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
        }),
        false,
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
          message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
        }),
        false,
      );
    }

    cb(null, true);
  },
};

@ApiTags('Admin Auth')
@Controller(AUTH_ROUTES.ADMIN_ROOT)
export class AdminAuthController {
  constructor(private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post(AUTH_ROUTES.LOGIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login (POST /api/v1/admin/login)' })
  async login(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto: AdminLoginDto) {
    const data = await this.authService.loginAdmin(dto, req.ip, req.get('user-agent'));
    if (data.refreshToken) {
      CookieUtil.setAdminRefreshTokenCookie(res, data.refreshToken);
    }
    const { refreshToken, ...responsePayload } = data;
    return ResponseUtil.success(responsePayload, MESSAGES.AUTH.LOGIN_SUCCESS);
  }

  @Post(AUTH_ROUTES.REFRESH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh admin tokens (POST /api/v1/admin/refresh)' })
  async refresh(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto?: RefreshTokenDto) {
    const token = dto?.refreshToken || req.cookies?.[CookieUtil.ADMIN_REFRESH_TOKEN_COOKIE_NAME] || req.cookies?.admin_refreshToken || req.cookies?.refreshToken;
    const data = await this.authService.refreshTokens(token, req.ip, req.get('user-agent'), 'admin');
    if (data.refreshToken) {
      CookieUtil.setAdminRefreshTokenCookie(res, data.refreshToken);
    }
    const { refreshToken, ...responsePayload } = data;
    return ResponseUtil.success(responsePayload, 'Token refreshed successfully');
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Post(AUTH_ROUTES.LOGOUT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin logout (POST /api/v1/admin/logout)' })
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.user.id);
    CookieUtil.clearAdminRefreshTokenCookie(res);
    return ResponseUtil.success(null, 'Logged out successfully');
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.PROFILE)
  @ApiOperation({ summary: 'Get current admin profile (GET /api/v1/admin/profile)' })
  async getProfile(@Req() req: any) {
    return ResponseUtil.success(req.user, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }
}

@ApiTags('Company Auth & Portal')
@Controller(AUTH_ROUTES.COMPANY_ROOT)
export class CompanyAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly companiesService: CompaniesService,
    private readonly reportsService: ReportsService,
    private readonly settingsService: SettingsService,
  ) {}

  @Get(AUTH_ROUTES.AUTH_SETTINGS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get company authentication settings (bypass vs strict mode) (GET /api/v1/company/auth-settings)' })
  async getAuthSettings() {
    const settings = await this.settingsService.getCompanyAuthSettings();
    return ResponseUtil.success(
      {
        otpVerificationEnabled: settings.otpVerificationEnabled,
        demoOtp: settings.demoOtp,
        bypassMode: !settings.otpVerificationEnabled,
        strictMode: settings.otpVerificationEnabled,
        bypass: !settings.otpVerificationEnabled,
      },
      'Company auth settings retrieved',
    );
  }

  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post(AUTH_ROUTES.LOGIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Company account login (POST /api/v1/company/login)' })
  async login(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto: CompanyLoginDto) {
    const data = await this.authService.loginCompany(dto, req.ip, req.get('user-agent'));
    if (data.refreshToken) {
      CookieUtil.setCompanyRefreshTokenCookie(res, data.refreshToken);
    }
    const { refreshToken, ...responsePayload } = data;
    return ResponseUtil.success(responsePayload, MESSAGES.AUTH.LOGIN_SUCCESS);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post(AUTH_ROUTES.FORGOT_PASSWORD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request company password reset OTP (POST /api/v1/company/forgot-password)' })
  async forgotPassword(@Body() dto: CompanyForgotPasswordDto) {
    // Check admin / system OTP bypass setting (matches driver pattern)
    const settings = await this.settingsService.getCompanyAuthSettings();

    if (!settings.otpVerificationEnabled) {
      return ResponseUtil.success(
        {
          message: 'OTP verification is bypassed by admin.',
          bypass: true,
          demoOtp: settings.demoOtp,
          otpVerificationEnabled: false,
        },
        'If an account exists for this email, you will receive an OTP or reset link.',
      );
    }

    // Strict mode: service generates and stores dynamic OTP, sends email via Nodemailer
    const data = await this.authService.companyForgotPassword(dto, settings);
    return ResponseUtil.success(data, data.message);
  }

  @Post(AUTH_ROUTES.RESET_PASSWORD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset company password with OTP (POST /api/v1/company/reset-password)' })
  async resetPassword(@Body() dto: CompanyResetPasswordDto) {
    // Check admin / system OTP bypass setting (matches driver pattern)
    const settings = await this.settingsService.getCompanyAuthSettings();

    const data = await this.authService.companyResetPassword(dto, settings);
    return ResponseUtil.success(data, data.message);
  }

  @Post(AUTH_ROUTES.REFRESH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh company tokens (POST /api/v1/company/refresh)' })
  async refresh(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto?: RefreshTokenDto) {
    const token = dto?.refreshToken || req.cookies?.[CookieUtil.COMPANY_REFRESH_TOKEN_COOKIE_NAME] || req.cookies?.company_refreshToken || req.cookies?.refreshToken;
    const data = await this.authService.refreshTokens(token, req.ip, req.get('user-agent'), 'partner');
    if (data.refreshToken) {
      CookieUtil.setCompanyRefreshTokenCookie(res, data.refreshToken);
    }
    const { refreshToken, ...responsePayload } = data;
    return ResponseUtil.success(responsePayload, 'Token refreshed successfully');
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Post(AUTH_ROUTES.LOGOUT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Company logout (POST /api/v1/company/logout)' })
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.user.id);
    CookieUtil.clearCompanyRefreshTokenCookie(res);
    return ResponseUtil.success(null, 'Logged out successfully');
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.PROFILE)
  @ApiOperation({ summary: 'Get current company profile (GET /api/v1/company/profile)' })
  async getProfile(@Req() req: any) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    const data = await this.companiesService.getCompanyById(companyId);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Patch(AUTH_ROUTES.PROFILE)
  @ApiOperation({ summary: 'Update company profile (PATCH /api/v1/company/profile)' })
  async updateProfile(@Req() req: any, @Body() dto: UpdateCompanyDto) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    const data = await this.companiesService.updateCompany(companyId, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.UPDATED);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.DASHBOARD)
  @ApiOperation({ summary: 'Get company dashboard analytics (GET /api/v1/company/dashboard)' })
  async getDashboard() {
    const data = await this.reportsService.getDashboardMetrics();
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.DOCUMENTS)
  @ApiOperation({ summary: 'Get current company compliance documents (GET /api/v1/company/documents)' })
  async getDocuments(@Req() req: any) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    const data = await this.companiesService.getCompanyDocuments(companyId);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Post(AUTH_ROUTES.DOCUMENTS)
  @UseInterceptors(FileInterceptor('file', multerOptions))
  @ApiOperation({ summary: 'Upload company compliance document (POST /api/v1/company/documents)' })
  async uploadDocument(
    @Req() req: any,
    @Body() dto: UploadCompanyDocumentDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    if (!file) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.DRIVERS.NO_FILE_PROVIDED,
      });
    }
    const data = await this.companiesService.uploadCompanyDocument(companyId, dto, file);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.DOCUMENTS_UPLOADED);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Delete(AUTH_ROUTES.DOCUMENT_BY_ID)
  @ApiOperation({ summary: 'Delete company compliance document (DELETE /api/v1/company/documents/:documentId)' })
  async deleteDocument(@Req() req: any, @Param('documentId', ParseIntPipe) documentId: number) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    await this.companiesService.deleteCompanyDocument(companyId, documentId);
    return ResponseUtil.success(null, MESSAGES.COMPANIES.DOCUMENT_DELETED);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.DOCUMENT_DOWNLOAD)
  @ApiOperation({ summary: 'Download company compliance document (GET /api/v1/company/documents/:documentId/download)' })
  async downloadDocument(
    @Req() req: any,
    @Param('documentId', ParseIntPipe) documentId: number,
    @Res() res: Response,
  ) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    const { filePath, mimeType, originalFilename } =
      await this.companiesService.getDocumentForDownload(companyId, documentId);

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${originalFilename}"`);
    res.sendFile(filePath);
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Post(AUTH_ROUTES.SUBMIT_REVIEW)
  @ApiOperation({ summary: 'Submit company compliance documents for verification (POST /api/v1/company/submit-review)' })
  async submitReview(@Req() req: any) {
    const companyId = req.user?.company_id || (req.user?.role === 'admin' ? 1 : null);
    if (!companyId) {
      throw new ForbiddenException('User account is not associated with any company profile');
    }
    const data = await this.companiesService.submitForReview(companyId);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SUBMITTED_FOR_REVIEW);
  }
}

@ApiTags('Driver Auth')
@Controller(AUTH_ROUTES.DRIVER_ROOT)
export class DriverAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpsService: OtpsService,
    private readonly driversService: DriversService,
    private readonly settingsService: SettingsService,
  ) {}

  @Get(AUTH_ROUTES.AUTH_SETTINGS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get driver authentication settings (bypass vs strict mode) (GET /api/v1/driver/auth-settings)' })
  async getAuthSettings() {
    const settings = await this.settingsService.getDriverAuthSettings();
    return ResponseUtil.success(
      {
        otpVerificationEnabled: settings.otpVerificationEnabled,
        demoOtp: settings.demoOtp,
        bypassMode: !settings.otpVerificationEnabled,
        strictMode: settings.otpVerificationEnabled,
        bypass: !settings.otpVerificationEnabled,
      },
      'Driver auth settings retrieved',
    );
  }

  @Get(AUTH_ROUTES.CHECK_PHONE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check if phone number is available for driver registration (GET /api/v1/driver/check-phone)' })
  async checkPhone(@Query('phone') phone: string) {
    if (!phone) {
      throw new BadRequestException('Phone number is required');
    }
    await this.authService.validateDriverPhoneAvailable(phone);
    return ResponseUtil.success({ available: true }, 'Phone number is available for registration');
  }

  @Post(AUTH_ROUTES.SEND_OTP)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send OTP to driver phone number (POST /api/v1/driver/send-otp)' })
  async sendOtp(@Body() dto: DriverSendOtpDto) {
    // 1. Strictly verify phone number does not already exist as a driver before sending OTP
    await this.authService.validateDriverPhoneAvailable(dto.phone);

    // 2. Check if admin has disabled signup verification (strict mode disabled)
    const settings = await this.settingsService.getDriverAuthSettings();
    if (!settings.otpVerificationEnabled) {
      return ResponseUtil.success(
        {
          message: 'OTP verification is bypassed by admin.',
          bypass: true,
          demoOtp: settings.demoOtp,
          otpVerificationEnabled: false,
        },
        'Verification is disabled by admin. Use demo OTP to continue.',
      );
    }

    // 3. Generate and dispatch verification OTP in strict mode
    const data = await this.otpsService.sendPhoneOtp(dto.phone, 'driver_registration');
    return ResponseUtil.success(
      {
        ...data,
        otpVerificationEnabled: true,
      },
      MESSAGES.OTP.GENERATED,
    );
  }

  @Post(AUTH_ROUTES.VERIFY_OTP)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify driver OTP code (POST /api/v1/driver/verify-otp)' })
  async verifyOtp(@Body() dto: DriverVerifyOtpDto) {
    const settings = await this.settingsService.getDriverAuthSettings();

    // If admin disabled OTP verification, accept the admin configured demo OTP directly
    if (!settings.otpVerificationEnabled) {
      const allowedCode = (settings.demoOtp || '123456').trim();
      if (dto.otp_code === allowedCode) {
        return ResponseUtil.success({ verified: true, bypass: true }, 'OTP verified successfully (Admin bypass mode)');
      }
      throw new BadRequestException({
        code: 'INVALID_OTP',
        message: `Invalid code. Admin verification bypass is active; enter code: ${allowedCode}`,
      });
    }

    await this.otpsService.verifyPhoneOtp(dto.phone, dto.otp_code, 'driver_registration');
    return ResponseUtil.success({ verified: true }, MESSAGES.OTP.VERIFIED);
  }

  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post(AUTH_ROUTES.LOGIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Driver mobile app login via phone (POST /api/v1/driver/login)' })
  async login(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto: DriverLoginDto) {
    console.log(`📱 [Driver Auth Controller] Received login request for phone: "${dto?.phone}" (IP: ${req.ip})`);
    const data = await this.authService.loginDriver(dto, req.ip, req.get('user-agent'));
    if (data.refreshToken) {
      CookieUtil.setDriverRefreshTokenCookie(res, data.refreshToken);
    }
    return ResponseUtil.success(data, MESSAGES.AUTH.LOGIN_SUCCESS);
  }

  @Post(AUTH_ROUTES.REGISTER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Driver registration (POST /api/v1/driver/register)' })
  async register(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto: DriverRegisterDto) {
    const data = await this.authService.registerDriver(dto, req.ip, req.get('user-agent'));
    if (data.refreshToken) {
      CookieUtil.setDriverRefreshTokenCookie(res, data.refreshToken);
    }
    return ResponseUtil.success(data, MESSAGES.AUTH.REGISTER_SUCCESS);
  }

  @Post(AUTH_ROUTES.REFRESH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh driver tokens (POST /api/v1/driver/refresh)' })
  async refresh(@Req() req: any, @Res({ passthrough: true }) res: Response, @Body() dto?: RefreshTokenDto) {
    const token = dto?.refreshToken || req.cookies?.[CookieUtil.DRIVER_REFRESH_TOKEN_COOKIE_NAME] || req.cookies?.driver_refreshToken || req.cookies?.refreshToken;
    const data = await this.authService.refreshTokens(token, req.ip, req.get('user-agent'), 'driver');
    if (data.refreshToken) {
      CookieUtil.setDriverRefreshTokenCookie(res, data.refreshToken);
    }
    return ResponseUtil.success(data, 'Token refreshed successfully');
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Post(AUTH_ROUTES.LOGOUT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Driver logout (POST /api/v1/driver/logout)' })
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.user.id);
    CookieUtil.clearDriverRefreshTokenCookie(res);
    return ResponseUtil.success(null, 'Logged out successfully');
  }

  /**
   * GET /api/v1/driver/profile
   * Returns the full driver profile by querying both users and drivers tables.
   * Response includes: name, email, phone, date_of_birth, license info, driver status.
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.PROFILE)
  @ApiOperation({ summary: 'Get current driver profile (GET /api/v1/driver/profile)' })
  async getProfile(@Req() req: any) {
    const profile = await this.driversService.getMyProfile(req.user.id);
    return ResponseUtil.success(profile, MESSAGES.DRIVERS.PROFILE_RETRIEVED);
  }

  /**
   * PATCH /api/v1/driver/profile
   * Allows the authenticated driver to update name, date_of_birth, and license fields.
   * All fields are optional — send only the fields you want to update.
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Patch(AUTH_ROUTES.PROFILE)
  @ApiOperation({ summary: 'Update current driver profile (PATCH /api/v1/driver/profile)' })
  async updateProfile(@Req() req: any, @Body() dto: UpdateDriverProfileDto) {
    const profile = await this.driversService.updateMyProfile(req.user.id, dto);
    return ResponseUtil.success(profile, MESSAGES.DRIVERS.PROFILE_UPDATED);
  }

  // ─────────────────────────────────────────────────────────────
  // DRIVER FORGOT PASSWORD (public — no JWT required)
  // ─────────────────────────────────────────────────────────────

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post(AUTH_ROUTES.FORGOT_PASSWORD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request driver password reset OTP (POST /api/v1/driver/forgot-password)' })
  async forgotPassword(@Body() dto: DriverForgotPasswordDto) {
    // Check admin OTP bypass setting (same pattern as sendOtp)
    const settings = await this.settingsService.getDriverAuthSettings();

    if (!settings.otpVerificationEnabled) {
      return ResponseUtil.success(
        {
          message: 'OTP verification is bypassed by admin.',
          bypass: true,
          demoOtp: settings.demoOtp,
          otpVerificationEnabled: false,
        },
        'If an account exists for this phone, you will receive an OTP to reset your password.',
      );
    }

    // Strict mode: service generates and stores the phone OTP
    const data = await this.authService.driverForgotPassword(dto, settings);
    return ResponseUtil.success(data, data.message);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post(AUTH_ROUTES.RESET_PASSWORD)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset driver password with OTP (POST /api/v1/driver/reset-password)' })
  async resetPassword(@Body() dto: DriverResetPasswordDto) {
    // Check admin OTP bypass setting (same pattern as verifyOtp)
    const settings = await this.settingsService.getDriverAuthSettings();

    const data = await this.authService.driverResetPassword(dto, settings);
    return ResponseUtil.success(data, data.message);
  }
}
