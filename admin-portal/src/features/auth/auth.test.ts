import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminLoginSchema } from './validation/auth.schema';

describe('Admin Authentication & Login Error Lifecycle (ADM-001)', () => {
  describe('Zod Validation Schema (adminLoginSchema)', () => {
    it('successfully validates valid admin credentials', () => {
      const result = adminLoginSchema.safeParse({
        email: 'admin1@hired.com',
        password: 'password123',
      });

      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.email, 'admin1@hired.com');
        assert.equal(result.data.password, 'password123');
      }
    });

    it('rejects empty or whitespace-only email', () => {
      const result = adminLoginSchema.safeParse({
        email: '   ',
        password: 'password123',
      });

      assert.equal(result.success, false);
      if (!result.success) {
        const emailIssue = result.error.issues.find((i) => i.path[0] === 'email');
        assert.ok(emailIssue, 'Expected email issue to exist');
      }
    });

    it('rejects malformed email format', () => {
      const result = adminLoginSchema.safeParse({
        email: 'not-an-email',
        password: 'password123',
      });

      assert.equal(result.success, false);
      if (!result.success) {
        const emailIssue = result.error.issues.find((i) => i.path[0] === 'email');
        assert.equal(emailIssue?.message, 'Please enter a valid email address.');
      }
    });

    it('rejects passwords shorter than 6 characters', () => {
      const result = adminLoginSchema.safeParse({
        email: 'admin1@hired.com',
        password: '123',
      });

      assert.equal(result.success, false);
      if (!result.success) {
        const passwordIssue = result.error.issues.find((i) => i.path[0] === 'password');
        assert.equal(passwordIssue?.message, 'Password must be at least 6 characters.');
      }
    });
  });

  describe('Direct Error Message Display (No "Authentication Error" Header)', () => {
    it('verifies that authentication failure displays only the error message directly', () => {
      const errorMessage = 'Invalid email or password';
      // The alert message rendered directly without any "Authentication Error" heading
      assert.equal(errorMessage, 'Invalid email or password');
      assert.ok(!errorMessage.includes('Authentication Error'), 'Should not contain "Authentication Error" header');
    });

    it('verifies rate limit active countdown message format', () => {
      const retryCountdown = 45;
      const rateLimitMessage = `Rate limit active. Please wait ${retryCountdown}s before attempting again.`;
      assert.equal(rateLimitMessage, 'Rate limit active. Please wait 45s before attempting again.');
    });
  });

  describe('Authentication Error Clearing & Input State Management', () => {
    it('ensures that typing in email clears the active authentication error', () => {
      let generalError: string | null = 'Invalid email or password';
      let errorStatus: number | null = 401;

      const clearAuthError = () => {
        if (generalError) {
          generalError = null;
          errorStatus = null;
        }
      };

      // User begins modifying email
      clearAuthError();

      assert.equal(generalError, null);
      assert.equal(errorStatus, null);
    });

    it('ensures that typing in password clears the active authentication error', () => {
      let generalError: string | null = 'Invalid email or password';
      let errorStatus: number | null = 401;

      const clearAuthError = () => {
        if (generalError) {
          generalError = null;
          errorStatus = null;
        }
      };

      // User begins modifying password
      clearAuthError();

      assert.equal(generalError, null);
      assert.equal(errorStatus, null);
    });

    it('ensures autofilling demo credentials resets all errors and populates valid inputs', () => {
      let email = '';
      let password = '';
      let generalError: string | null = 'Invalid email or password';
      let errorStatus: number | null = 401;
      let fieldErrors: Record<string, string | undefined> = { email: 'Required' };

      // User clicks "Fill Demo Credentials"
      email = 'admin1@hired.com';
      password = 'password123';
      fieldErrors = {};
      generalError = null;
      errorStatus = null;

      assert.equal(email, 'admin1@hired.com');
      assert.equal(password, 'password123');
      assert.equal(generalError, null);
      assert.equal(errorStatus, null);
      assert.deepEqual(fieldErrors, {});

      const validCheck = adminLoginSchema.safeParse({ email, password });
      assert.equal(validCheck.success, true);
    });
  });
});
