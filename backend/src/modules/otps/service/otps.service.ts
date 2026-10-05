import { Injectable, BadRequestException } from '@nestjs/common';
import { OtpsRepository } from '../repository/otps.repository';
import { GenerateOtpDto, VerifyOtpDto } from '../validation/otps.dto';
import { Otp } from '../model/otps.model';
import { OtpUtil } from '../../../shared/utils/otp.util';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class OtpsService {
  constructor(private readonly otpsRepository: OtpsRepository) {}

  async generateOtp(dto: GenerateOtpDto): Promise<Otp> {
    const code = OtpUtil.generateNumericOtp(6);
    return this.otpsRepository.createOtp(code, dto.purpose, dto.user_id, dto.trip_id);
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ success: boolean; message: string }> {
    const otp = await this.otpsRepository.findActiveOtp(dto.purpose, dto.user_id, dto.trip_id);

    if (!otp) {
      throw new BadRequestException({
        code: ERROR_CODES.OTP_EXPIRED,
        message: MESSAGES.OTP.EXPIRED,
      });
    }

    if (otp.attempts >= 3) {
      await this.otpsRepository.markExpired(otp.id);
      throw new BadRequestException({
        code: ERROR_CODES.OTP_MAX_ATTEMPTS_EXCEEDED,
        message: MESSAGES.OTP.MAX_ATTEMPTS,
      });
    }

    if (otp.otp_code !== dto.otp_code) {
      await this.otpsRepository.incrementAttempts(otp.id);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: MESSAGES.OTP.INVALID,
      });
    }

    await this.otpsRepository.markVerified(otp.id);
    return {
      success: true,
      message: MESSAGES.OTP.VERIFIED,
    };
  }
}
