import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loginSchema } from '../src/validation/login.schema';
import { signupSchema } from '../src/validation/signup.schema';
import { forgotPasswordSchema } from '../src/validation/forgotPassword.schema';

describe('Driver Mobile App - Authentication & Lifecycle (PRD D-01 & Technical Guidelines 19.2)', () => {
  describe('Driver Login Validation (loginSchema)', () => {
    it('accepts valid 10-digit Indian phone number and password', () => {
      const result = loginSchema.safeParse({
        phone: '9876543210',
        password: 'ValidDriverPass123!',
      });
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.phone, '9876543210');
      }
    });

    it('accepts phone numbers with +91 country code prefix', () => {
      const result = loginSchema.safeParse({
        phone: '+919876543210',
        password: 'DriverPassword123!',
      });
      assert.equal(result.success, true);
    });

    it('rejects phone numbers with fewer than 10 digits', () => {
      const result = loginSchema.safeParse({
        phone: '98765432',
        password: 'ValidPassword123!',
      });
      assert.equal(result.success, false);
      if (!result.success) {
        assert.ok(result.error.issues.some((i) => i.path.includes('phone')));
      }
    });

    it('rejects empty or whitespace-only password', () => {
      const result = loginSchema.safeParse({
        phone: '9876543210',
        password: '   ',
      });
      assert.equal(result.success, false);
      if (!result.success) {
        assert.ok(result.error.issues.some((i) => i.path.includes('password')));
      }
    });
  });

  describe('Driver Registration / Signup Validation (signupSchema)', () => {
    const validSignupData = {
      name: 'Ramesh Kumar',
      email: 'ramesh.driver@gmail.com',
      password: 'SecurePassword1!',
      confirmPassword: 'SecurePassword1!',
    };

    it('accepts valid complete driver signup details', () => {
      const result = signupSchema.safeParse(validSignupData);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.name, 'Ramesh Kumar');
        assert.equal(result.data.email, 'ramesh.driver@gmail.com');
      }
    });

    it('rejects driver names shorter than 3 characters or with numbers', () => {
      const shortNameResult = signupSchema.safeParse({
        ...validSignupData,
        name: 'Ra',
      });
      assert.equal(shortNameResult.success, false);

      const numericNameResult = signupSchema.safeParse({
        ...validSignupData,
        name: 'Ramesh123',
      });
      assert.equal(numericNameResult.success, false);
    });

    it('rejects malformed email formats', () => {
      const result = signupSchema.safeParse({
        ...validSignupData,
        email: 'invalid-email-no-domain',
      });
      assert.equal(result.success, false);
      if (!result.success) {
        assert.ok(result.error.issues.some((i) => i.path.includes('email')));
      }
    });

    it('enforces password complexity: requires uppercase, number, and special character', () => {
      const missingUpper = signupSchema.safeParse({
        ...validSignupData,
        password: 'password123!',
        confirmPassword: 'password123!',
      });
      assert.equal(missingUpper.success, false);

      const missingNumber = signupSchema.safeParse({
        ...validSignupData,
        password: 'Password!',
        confirmPassword: 'Password!',
      });
      assert.equal(missingNumber.success, false);

      const missingSymbol = signupSchema.safeParse({
        ...validSignupData,
        password: 'Password123',
        confirmPassword: 'Password123',
      });
      assert.equal(missingSymbol.success, false);
    });

    it('rejects mismatched password and confirmPassword', () => {
      const result = signupSchema.safeParse({
        ...validSignupData,
        confirmPassword: 'DifferentPassword1!',
      });
      assert.equal(result.success, false);
      if (!result.success) {
        assert.ok(result.error.issues.some((i) => i.path.includes('confirmPassword')));
      }
    });
  });

  describe('Driver Password Recovery (forgotPasswordSchema)', () => {
    it('accepts valid phone, 6-digit numeric OTP, and matched passwords', () => {
      const result = forgotPasswordSchema.safeParse({
        phone: '9876543210',
        otp: '654321',
        newPassword: 'NewDriverPass123',
        confirmPassword: 'NewDriverPass123',
      });
      assert.equal(result.success, true);
    });

    it('rejects non-numeric or non-6-digit OTP codes', () => {
      const nonNumeric = forgotPasswordSchema.safeParse({
        phone: '9876543210',
        otp: 'ABC123',
        newPassword: 'NewDriverPass123',
        confirmPassword: 'NewDriverPass123',
      });
      assert.equal(nonNumeric.success, false);

      const wrongLength = forgotPasswordSchema.safeParse({
        phone: '9876543210',
        otp: '12345',
        newPassword: 'NewDriverPass123',
        confirmPassword: 'NewDriverPass123',
      });
      assert.equal(wrongLength.success, false);
    });
  });
});
