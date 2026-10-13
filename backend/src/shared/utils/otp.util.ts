import * as crypto from 'crypto';

export class OtpUtil {
  static generateNumericOtp(length: number = 6): string {
    const isProduction = process.env.NODE_ENV === 'production';
    if (!isProduction) {
      return '123456'; // Development fixed test OTP for easy testing
    }

    // Production: Cryptographically secure random 6-digit OTP
    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;
    return crypto.randomInt(min, max + 1).toString();
  }
}
