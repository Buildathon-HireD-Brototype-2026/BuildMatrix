import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SettingsService } from '../service/settings.service';
import { SmsService } from '../../../shared/sms/sms.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { MESSAGES } from '../../../shared/constants/messages';
import { SETTINGS_ROUTES } from '../routes/settings.routes';
import {
  UpdateAuthSettingsDto,
  UpdateSmsGatewaySettingsDto,
  TestSmsDispatchDto,
} from '../validation/settings.dto';

@ApiTags('Settings')
@Controller()
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly smsService: SmsService,
  ) {}

  /**
   * Public endpoint for driver app to get current signup OTP configuration
   * GET /api/v1/driver/auth-settings
   */
  @Get(SETTINGS_ROUTES.DRIVER_AUTH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get driver signup authentication settings (GET /api/v1/driver/auth-settings)' })
  async getDriverAuthSettings() {
    const data = await this.settingsService.getDriverAuthSettings();
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * Public endpoint for company portal to get current forgot/reset password OTP configuration
   * GET /api/v1/company/auth-settings
   */
  @Get(SETTINGS_ROUTES.COMPANY_AUTH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get company authentication settings (GET /api/v1/company/auth-settings)' })
  async getCompanyAuthSettings() {
    const data = await this.settingsService.getCompanyAuthSettings();
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * Public endpoint to get platform auth mode (strict vs bypass)
   * GET /api/v1/public/auth-settings
   */
  @Get(SETTINGS_ROUTES.PUBLIC_AUTH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get public platform auth mode settings (strict vs bypass)' })
  async getPublicAuthSettings() {
    const driverAuth = await this.settingsService.getDriverAuthSettings();
    const companyAuth = await this.settingsService.getCompanyAuthSettings();
    return ResponseUtil.success(
      {
        strictMode: driverAuth.otpVerificationEnabled,
        driverStrict: driverAuth.otpVerificationEnabled,
        companyStrict: companyAuth.otpVerificationEnabled,
        bypassMode: !driverAuth.otpVerificationEnabled,
      },
      MESSAGES.SUCCESS.DATA_RETRIEVED,
    );
  }

  /**
   * Admin endpoint to inspect current settings
   * GET /api/v1/admin/settings
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Get(SETTINGS_ROUTES.ADMIN_SETTINGS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin get all platform settings (GET /api/v1/admin/settings)' })
  async getAdminSettings() {
    const driverAuth = await this.settingsService.getDriverAuthSettings();
    const companyAuth = await this.settingsService.getCompanyAuthSettings();
    const smsGateway = await this.settingsService.getSmsGatewaySettings();
    const all = await this.settingsService.getAllSettings();
    return ResponseUtil.success(
      {
        driver_signup_otp_verification_enabled: driverAuth.otpVerificationEnabled,
        driver_signup_demo_otp: driverAuth.demoOtp,
        driverAuth,
        company_otp_verification_enabled: companyAuth.otpVerificationEnabled,
        company_demo_otp: companyAuth.demoOtp,
        companyAuth,
        smsGateway,
        all,
      },
      MESSAGES.SUCCESS.DATA_RETRIEVED,
    );
  }

  /**
   * Admin endpoint to update driver auth OTP settings
   * PATCH /api/v1/admin/settings/driver-auth
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Patch(SETTINGS_ROUTES.ADMIN_DRIVER_AUTH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin update driver signup OTP settings (PATCH /api/v1/admin/settings/driver-auth)' })
  async updateDriverAuthSettings(@Body() dto: UpdateAuthSettingsDto) {
    const isEnabled = dto.otpVerificationEnabled !== undefined ? dto.otpVerificationEnabled : true;
    const updated = await this.settingsService.updateDriverAuthSettings(
      isEnabled,
      dto.demoOtp,
    );
    return ResponseUtil.success(
      {
        driver_signup_otp_verification_enabled: updated.otpVerificationEnabled,
        driver_signup_demo_otp: updated.demoOtp,
        ...updated,
      },
      'Driver authentication settings updated successfully',
    );
  }

  /**
   * Admin endpoint to update company auth OTP settings
   * PATCH /api/v1/admin/settings/company-auth
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Patch(SETTINGS_ROUTES.ADMIN_COMPANY_AUTH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin update company auth OTP settings (PATCH /api/v1/admin/settings/company-auth)' })
  async updateCompanyAuthSettings(@Body() dto: UpdateAuthSettingsDto) {
    const isEnabled = dto.otpVerificationEnabled !== undefined ? dto.otpVerificationEnabled : true;
    const updated = await this.settingsService.updateCompanyAuthSettings(
      isEnabled,
      dto.demoOtp,
    );
    return ResponseUtil.success(
      {
        company_otp_verification_enabled: updated.otpVerificationEnabled,
        company_demo_otp: updated.demoOtp,
        ...updated,
      },
      'Company authentication settings updated successfully',
    );
  }

  /**
   * Admin endpoint to inspect SMS Gateway / Fast2SMS configuration
   * GET /api/v1/admin/settings/sms-gateway
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Get(SETTINGS_ROUTES.ADMIN_SMS_GATEWAY)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin get SMS gateway settings (GET /api/v1/admin/settings/sms-gateway)' })
  async getSmsGatewaySettings() {
    const data = await this.settingsService.getSmsGatewaySettings();
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * Admin endpoint to update SMS Gateway & Fast2SMS configuration
   * PATCH /api/v1/admin/settings/sms-gateway
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Patch(SETTINGS_ROUTES.ADMIN_SMS_GATEWAY)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin update SMS gateway settings (PATCH /api/v1/admin/settings/sms-gateway)' })
  async updateSmsGatewaySettings(@Req() req: any, @Body() dto: UpdateSmsGatewaySettingsDto) {
    const data = await this.settingsService.updateSmsGatewaySettings(dto, req.user?.id);
    return ResponseUtil.success(data, 'SMS Gateway settings updated successfully');
  }

  /**
   * Admin endpoint to send a live test SMS via configured gateway
   * POST /api/v1/admin/settings/sms-gateway/test
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post(SETTINGS_ROUTES.ADMIN_SMS_TEST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin send test SMS via configured gateway (POST /api/v1/admin/settings/sms-gateway/test)' })
  async testSmsGateway(@Body() dto: TestSmsDispatchDto) {
    if (!dto.phone || !dto.phone.trim()) {
      throw new BadRequestException('Phone number is required for test SMS delivery');
    }

    const testMessage = 'This is a test SMS from HireD Admin Portal. Your SMS gateway is active and working perfectly!';
    const result = await this.smsService.sendSms(dto.phone.trim(), testMessage, { purpose: 'admin_test_dispatch' });

    if (!result.success) {
      throw new BadRequestException(`SMS Dispatch Failed: ${result.error || 'Check your gateway credentials'}`);
    }

    return ResponseUtil.success(
      result,
      `Test SMS dispatched successfully via ${result.provider.toUpperCase()}`,
    );
  }
}
