import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SettingsService } from '../service/settings.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { MESSAGES } from '../../../shared/constants/messages';
import { UpdateAuthSettingsDto } from '../validation/settings.dto';

@ApiTags('Settings')
@Controller()
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  /**
   * Public endpoint for driver app to get current signup OTP configuration
   * GET /api/v1/driver/auth-settings
   */
  @Get('driver/auth-settings')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get driver signup authentication settings (GET /api/v1/driver/auth-settings)' })
  async getDriverAuthSettings() {
    const data = await this.settingsService.getDriverAuthSettings();
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * Admin endpoint to inspect current settings
   * GET /api/v1/admin/settings
   */
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Get('admin/settings')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin get all platform settings (GET /api/v1/admin/settings)' })
  async getAdminSettings() {
    const driverAuth = await this.settingsService.getDriverAuthSettings();
    const all = await this.settingsService.getAllSettings();
    return ResponseUtil.success(
      {
        driver_signup_otp_verification_enabled: driverAuth.otpVerificationEnabled,
        driver_signup_demo_otp: driverAuth.demoOtp,
        driverAuth,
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
  @Patch('admin/settings/driver-auth')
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
}
