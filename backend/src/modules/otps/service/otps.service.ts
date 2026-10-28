import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import { OtpsRepository } from '../repository/otps.repository';
import { GenerateOtpDto, VerifyOtpDto } from '../validation/otps.dto';
import { Otp } from '../model/otps.model';
import { OtpUtil } from '../../../shared/utils/otp.util';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { SmsService } from '../../../shared/sms/sms.service';

@Injectable()
export class OtpsService {
  constructor(
    private readonly otpsRepository: OtpsRepository,
    @Optional() private readonly smsService?: SmsService,
  ) {}

  async generateOtp(dto: GenerateOtpDto): Promise<Otp> {
    const code = OtpUtil.generateNumericOtp(6);
    return this.otpsRepository.createOtp(code, dto.purpose, dto.user_id, dto.trip_id);
  }

  async sendPhoneOtp(phone: string, purpose: string = 'driver_registration'): Promise<{ message: string }> {
    const code = OtpUtil.generateNumericOtp(6);
    await this.otpsRepository.createOtpByPhone(phone, code, purpose);

    // Dispatch real SMS in strict mode via configured SMS Gateway (Twilio / Fast2SMS / Console)
    if (this.smsService) {
      await this.smsService.sendOtp(phone, code, purpose);
    }

    return {
      message: MESSAGES.OTP.GENERATED,
    };
  }

  async verifyPhoneOtp(phone: string, otpCode: string, purpose: string = 'driver_registration'): Promise<boolean> {
    const otp = await this.otpsRepository.findActiveOtpByPhone(phone, purpose);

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

    if (otp.otp_code !== otpCode) {
      await this.otpsRepository.incrementAttempts(otp.id);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: MESSAGES.OTP.INVALID,
      });
    }

    await this.otpsRepository.markVerified(otp.id);
    return true;
  }

  async sendEmailOtp(
    email: string,
    purpose: string = 'company_password_reset',
  ): Promise<{ otpCode: string; message: string }> {
    const code = OtpUtil.generateNumericOtp(6);
    await this.otpsRepository.createOtpByEmail(email, code, purpose);
    return {
      otpCode: code,
      message: MESSAGES.OTP.GENERATED,
    };
  }

  async verifyEmailOtp(
    email: string,
    otpCode: string,
    purpose: string = 'company_password_reset',
  ): Promise<boolean> {
    const otp = await this.otpsRepository.findActiveOtpByEmail(email, purpose);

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

    if (otp.otp_code !== otpCode) {
      await this.otpsRepository.incrementAttempts(otp.id);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: MESSAGES.OTP.INVALID,
      });
    }

    await this.otpsRepository.markVerified(otp.id);
    return true;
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
