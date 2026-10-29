import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Exercise the actual services with Axios adapters; no live credentials or writes.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { authService } = await server.ssrLoadModule('/src/features/auth/services/authApi.ts');
  const { loginSchema, forgotPasswordSchema, resetPasswordSchema } = await server.ssrLoadModule('/src/features/auth/auth.schema.ts');
  const { errorMessage } = await server.ssrLoadModule('/src/utils/errors.ts');
  const session = { accessToken: 'test-access', refreshToken: 'test-refresh', user: { id: 1, name: 'Test company', email: 'company@example.com', role: 'partner' } };
  let requests = 0;
  api.defaults.adapter = async config => {
    requests++;
    assert.equal(config.url, '/company/login');
    assert.equal(config.method, 'post');
    assert.deepEqual(JSON.parse(config.data), { email: 'company@example.com', password: 'test-password' });
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: session } };
  };
  assert.deepEqual(await authService.login({ email: 'company@example.com', password: 'test-password' }), session);
  assert.equal(requests, 1);

  for (const data of [ { success: true, data: {} }, { success: false, data: session }, { success: true, data: { ...session, user: { ...session.user, role: 'driver' } } } ]) {
    api.defaults.adapter = async config => ({ config, status: 200, statusText: 'OK', headers: {}, data });
    await assert.rejects(() => authService.login({ email: 'company@example.com', password: 'test-password' }), /Unable to establish/);
  }

  setAccessToken(session.accessToken);
  api.defaults.adapter = async config => {
    assert.equal(config.url, '/company/logout');
    assert.equal(config.method, 'post');
    assert.equal(config.headers.Authorization, 'Bearer test-access');
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: null } };
  };
  await authService.logout();
  setAccessToken();
  assert.equal(api.defaults.headers.common.Authorization, undefined);

  let recoveryRequests = 0;
  api.defaults.adapter = async config => {
    recoveryRequests++;
    assert.equal(config.url, '/company/forgot-password');
    assert.deepEqual(JSON.parse(config.data), { email: 'company@example.com' });
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: null } };
  };
  await authService.forgotPassword('  company@example.com  ');
  assert.equal(recoveryRequests, 1);
  await assert.rejects(() => authService.forgotPassword('not-an-email'));
  assert.equal(recoveryRequests, 1, 'Invalid values must never reach Axios');

  assert.equal(loginSchema.safeParse({ email: 'company@example.com', password: '123456' }).success, true);
  assert.equal(loginSchema.safeParse({ email: 'company@example.com', password: '12345' }).success, false);
  assert.equal(forgotPasswordSchema.safeParse({ email: '' }).success, false);
  assert.equal(forgotPasswordSchema.safeParse({ email: `${'x'.repeat(255)}@example.com` }).success, false);

  const reset = { email: '  company@example.com ', verificationMethod: 'otp', verificationCode: ' 012345 ', newPassword: ' Password123! with spaces ', confirmPassword: ' Password123! with spaces ' };
  let resets = 0;
  for (const method of ['otp', 'token']) {
    const verificationCode = method === 'otp' ? '012345' : 'opaque-reset-token';
    api.defaults.adapter = async config => {
      resets++;
      assert.equal(config.url, '/company/reset-password');
      assert.equal(config.method, 'post');
      assert.deepEqual(JSON.parse(config.data), {
        email: 'company@example.com', [method]: verificationCode,
        newPassword: reset.newPassword, confirmPassword: reset.confirmPassword,
      });
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: null } };
    };
    await authService.resetPassword({ ...reset, verificationMethod: method, verificationCode: ` ${verificationCode} ` });
  }
  assert.equal(resets, 2);
  for (const invalid of [
    { email: 'broken' }, { verificationCode: '' }, { verificationCode: '12345' }, { verificationCode: '1234567' },
    { verificationCode: 'abcdef' }, { verificationMethod: 'token', verificationCode: 'token with spaces' },
    { verificationCode: 'a'.repeat(2049) }, { verificationMethod: 'unknown' },
    { newPassword: '1234567', confirmPassword: '1234567' }, { newPassword: ' '.repeat(8), confirmPassword: ' '.repeat(8) },
    { newPassword: 'a'.repeat(101), confirmPassword: 'a'.repeat(101) }, { confirmPassword: 'mismatch' },
    { newPassword: 'NoNumberOrSpecial!', confirmPassword: 'NoNumberOrSpecial!' },
    { newPassword: 'NoSpecial123', confirmPassword: 'NoSpecial123' },
  ]) {
    assert.equal(resetPasswordSchema.safeParse({ ...reset, ...invalid }).success, false);
    await assert.rejects(() => authService.resetPassword({ ...reset, ...invalid }));
  }
  assert.equal(resets, 2, 'Invalid resets must never reach Axios');
  for (const response of [null, {}, { success: false }, { success: 'true' }]) {
    api.defaults.adapter = async config => ({ config, status: 200, statusText: 'OK', headers: {}, data: response });
    await assert.rejects(() => authService.forgotPassword('company@example.com'), /Unable to request/);
    await assert.rejects(() => authService.resetPassword(reset), /Unable to reset/);
  }
  assert.equal(errorMessage({ isAxiosError: true, response: { status: 401, data: { error: { message: 'Invalid credentials' } } } }), 'Invalid credentials');
  assert.match(errorMessage({ isAxiosError: true }), /Unable to reach/);
  assert.match(errorMessage({ isAxiosError: true, response: { status: 500 } }), /temporarily unavailable/);

  // Test getAuthSettings in bypass mode and fallback handling
  api.defaults.adapter = async config => {
    assert.equal(config.url, '/company/auth-settings');
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: true, data: { otpVerificationEnabled: false, demoOtp: '123456', bypassMode: true, bypass: true } },
    };
  };
  const bypassSettings = await authService.getAuthSettings();
  assert.equal(bypassSettings.otpVerificationEnabled, false);
  assert.equal(bypassSettings.bypassMode, true);
  assert.equal(bypassSettings.demoOtp, '123456');

  // Test getAuthSettings fallback to public auth-settings if company endpoint returns error
  api.defaults.adapter = async config => {
    if (config.url === '/company/auth-settings') {
      throw new Error('Not found');
    }
    if (config.url === '/public/auth-settings') {
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { success: true, data: { strictMode: false, bypassMode: true } },
      };
    }
    throw new Error('Unexpected URL');
  };
  const fallbackSettings = await authService.getAuthSettings();
  assert.equal(fallbackSettings.bypassMode, true);
  assert.equal(fallbackSettings.otpVerificationEnabled, false);

  console.log('PASS: Zod validation, login, logout, forgot/reset contracts, OTP and token payloads, invalid submissions blocked, error handling.');
} finally {
  await server.close();
}
