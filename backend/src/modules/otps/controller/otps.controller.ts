import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { OtpsService } from '../service/otps.service';
import { GenerateOtpDto, VerifyOtpDto } from '../validation/otps.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { OTPS_ROUTES } from '../routes/otps.routes';

@Controller(OTPS_ROUTES.ROOT)
export class OtpsController {
  constructor(private readonly otpsService: OtpsService) {}

  @Post(OTPS_ROUTES.GENERATE)
  @HttpCode(HttpStatus.CREATED)
  async generateOtp(@Body() dto: GenerateOtpDto) {
    const data = await this.otpsService.generateOtp(dto);
    return {
      message: MESSAGES.OTP.GENERATED,
      data,
    };
  }

  @Post(OTPS_ROUTES.VERIFY)
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    const data = await this.otpsService.verifyOtp(dto);
    return {
      message: MESSAGES.OTP.VERIFIED,
      data,
    };
  }
}
