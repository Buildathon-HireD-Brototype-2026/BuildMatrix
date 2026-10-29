import { OtpUtil } from './otp.util';

describe('OtpUtil', () => {
  it('should generate a 6-digit numeric OTP by default', () => {
    const otp = OtpUtil.generateNumericOtp();
    expect(otp).toHaveLength(6);
    expect(/^\d{6}$/.test(otp)).toBe(true);
    const num = parseInt(otp, 10);
    expect(num).toBeGreaterThanOrEqual(100000);
    expect(num).toBeLessThanOrEqual(999999);
  });

  it('should generate non-deterministic random numbers across multiple invocations', () => {
    const otps = new Set<string>();
    for (let i = 0; i < 50; i++) {
      otps.add(OtpUtil.generateNumericOtp(6));
    }
    // Across 50 random 6-digit generations, there should be many distinct values, not a static fixed code
    expect(otps.size).toBeGreaterThan(40);
  });

  it('should support custom lengths', () => {
    const otp4 = OtpUtil.generateNumericOtp(4);
    expect(otp4).toHaveLength(4);
    expect(/^\d{4}$/.test(otp4)).toBe(true);

    const otp8 = OtpUtil.generateNumericOtp(8);
    expect(otp8).toHaveLength(8);
    expect(/^\d{8}$/.test(otp8)).toBe(true);
  });
});
