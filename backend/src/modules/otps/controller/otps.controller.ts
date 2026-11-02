import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { OtpsService } from '../service/otps.service';
import { GenerateOtpDto, VerifyOtpDto } from '../validation/otps.dto';
import { MESSAGES } from '../../../shared/constants/messages';
import { OTPS_ROUTES } from '../routes/otps.routes';

@ApiTags('OTP Engine')
@Controller(OTPS_ROUTES.ROOT)
export class OtpsController {
  constructor(private readonly otpsService: OtpsService) {}

  @Post(OTPS_ROUTES.GENERATE)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Generate dynamic 6-digit one-time password for verification flow' })
  @ApiResponse({ status: 201, description: 'OTP generated and dispatched successfully' })
  async generateOtp(@Body() dto: GenerateOtpDto) {
    const data = await this.otpsService.generateOtp(dto);
    return {
      message: MESSAGES.OTP.GENERATED,
      data,
    };
  }

  @Post(OTPS_ROUTES.VERIFY)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify dynamic 6-digit OTP code against operation purpose' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    const data = await this.otpsService.verifyOtp(dto);
    return {
      message: MESSAGES.OTP.VERIFIED,
      data,
    };
  }
}
