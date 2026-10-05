export class OtpUtil {
  static generateNumericOtp(length: number = 6): string {
    let digits = '0123456789';
    let otp = '';
    for (let i = 0; i < length; i++) {
      otp += digits[Math.floor(Math.random() * 10)];
    }
    return otp;
  }
}
