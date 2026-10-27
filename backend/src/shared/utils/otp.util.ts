import * as crypto from 'crypto';

export class OtpUtil {
  /**
   * Generates a cryptographically secure random numeric OTP of the specified length.
   * e.g., for length = 6, generates a random number between 100000 and 999999.
   */
  static generateNumericOtp(length: number = 6): string {
    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;
    return crypto.randomInt(min, max + 1).toString();
  }
}
