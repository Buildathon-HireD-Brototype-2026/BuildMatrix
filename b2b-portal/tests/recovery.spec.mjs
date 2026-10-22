import { expect, test } from '@playwright/test';

test('Zod blocks invalid login and associates field errors with inputs', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/v1/company/login', route => { requests++; return route.fulfill({ status: 401, json: { success: false, error: { message: 'Invalid credentials' } } }); });
  await page.goto('/login');
  await page.getByLabel('Company email').fill('not-an-email');
  await page.getByLabel('Password', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByLabel('Company email')).toBeFocused();
  await expect(page.getByLabel('Company email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Company email')).toHaveAccessibleDescription('Enter a valid email address.');
  await expect(page.getByText('Password must be at least 6 characters.')).toBeVisible();
  expect(requests).toBe(0);
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid credentials');
  expect(requests).toBe(1);
});

test('forgot password validates, handles backend failure, and passes email to OTP reset', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/v1/company/forgot-password', route => {
    attempts++;
    expect(route.request().postDataJSON()).toEqual({ email: 'company@example.com' });
    return route.fulfill(attempts === 1 ? { status: 503, json: { success: false } } : { json: { success: true, data: null } });
  });
  await page.goto('/forgot-password');
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByLabel('Company email')).toBeFocused();
  await expect(page.getByText('Enter your company email.')).toBeVisible();
  expect(attempts).toBe(0);
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByRole('status')).toContainText('If an account exists');
  await page.getByRole('link', { name: 'Continue to reset password' }).click();
  await expect(page.locator('input[name="email"]')).toHaveValue('company@example.com');
  await expect(page.getByRole('textbox', { name: 'Email OTP' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Resend OTP in \d+s/ })).toBeDisabled();
});

test('OTP reset blocks invalid code and password mismatch, then submits once and returns to login', async ({ page }) => {
  let resets = 0;
  let completeReset;
  const resetPending = new Promise(resolve => { completeReset = resolve; });
  await page.route('**/api/v1/company/reset-password', async route => {
    resets++;
    expect(route.request().postDataJSON()).toEqual({ email: 'company@example.com', otp: '012345', newPassword: 'New-password-123', confirmPassword: 'New-password-123' });
    await resetPending;
    await route.fulfill({ json: { success: true, data: null } });
  });
  await page.addInitScript(() => {
    sessionStorage.setItem('hired_from_forgot_password', 'true');
    sessionStorage.setItem('hired_recovery_email', 'company@example.com');
  });
  await page.goto('/reset-password?email=company%40example.com');
  // Verify that visible Company email field, radio method selector, and password length hint are completely absent
  await expect(page.getByLabel('Company email')).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByText('Use 8–100 characters.')).toHaveCount(0);

  await page.getByRole('textbox', { name: 'Email OTP', exact: true }).fill('abc123');
  await page.getByLabel('New password', { exact: true }).fill('short');
  await page.getByLabel('Confirm password', { exact: true }).fill('different');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await expect(page.getByText('Enter the 6-digit OTP from your email.')).toBeVisible();
  await expect(page.getByText('Use at least 8 characters for your new password.')).toBeVisible();
  await expect(page.getByText('Passwords do not match.')).toBeVisible();
  expect(resets).toBe(0);
  await page.getByRole('textbox', { name: 'Email OTP', exact: true }).fill('012345');
  await page.getByLabel('New password', { exact: true }).fill('New-password-123');
  await page.getByLabel('Confirm password', { exact: true }).fill('New-password-123');
  await page.getByRole('button', { name: 'Show new password' }).click();
  await expect(page.getByLabel('New password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resetting password…' })).toBeDisabled();
  await expect(page.getByLabel('New password', { exact: true })).toBeDisabled();
  await expect.poll(() => resets).toBe(1);
  completeReset();
  await expect(page.getByRole('heading', { name: 'Password reset', exact: true })).toBeVisible();
  await expect(page.getByLabel('New password', { exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Sign in with new password' }).click();
  await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
});

test('emailed code is captured, removed from the URL, and submitted', async ({ page }) => {
  await page.route('**/api/v1/company/reset-password', route => {
    expect(route.request().postDataJSON()).toEqual({ email: 'company@example.com', otp: '123456', newPassword: 'New-password-123', confirmPassword: 'New-password-123' });
    return route.fulfill({ json: { success: true, data: null } });
  });
  await page.goto('/reset-password?otp=123456&email=company%40example.com');
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.locator('input[name="verificationCode"]')).toHaveValue('123456');
  await expect(page.locator('input[name="email"]')).toHaveValue('company@example.com');
  await page.getByLabel('New password', { exact: true }).fill('New-password-123');
  await page.getByLabel('Confirm password', { exact: true }).fill('New-password-123');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('reset successfully');
});

test('expired OTP stays an error and offers a fresh recovery request with 1-minute cooldown', async ({ page }) => {
  let forgotPasswordCalls = 0;
  await page.route('**/api/v1/company/forgot-password', route => {
    forgotPasswordCalls++;
    expect(route.request().postDataJSON()).toEqual({ email: 'company@example.com' });
    return route.fulfill({
      json: {
        success: true,
        data: { message: 'If an account exists for this email, you will receive an OTP or reset link.' },
      },
    });
  });
  await page.route('**/api/v1/company/reset-password', route =>
    route.fulfill({ status: 400, json: { success: false, error: { message: 'Invalid or expired OTP code.' } } }),
  );
  await page.goto('/reset-password?email=company%40example.com');
  await page.locator('input[name="verificationCode"]').fill('123456');
  await page.getByLabel('New password', { exact: true }).fill('New-password-123');
  await page.getByLabel('Confirm password', { exact: true }).fill('New-password-123');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid or expired OTP code.');
  await expect(page.getByRole('link', { name: 'Sign in with new password' })).toHaveCount(0);

  // When cooldown is 0, Resend OTP button is enabled
  const resendBtn = page.getByRole('button', { name: 'Resend OTP' });
  await expect(resendBtn).toBeEnabled();
  await resendBtn.click();
  expect(forgotPasswordCalls).toBe(1);

  // Success message is displayed and OTP code input is cleared
  await expect(page.getByRole('status')).toContainText('If an account exists');
  await expect(page.locator('input[name="verificationCode"]')).toHaveValue('');

  // 1-minute cooldown is immediately enforced
  await expect(page.getByRole('button', { name: /Resend OTP in (5\d|60)s/ })).toBeDisabled();
});

test('reloading reset-password preserves active 1-minute OTP cooldown', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('hired_from_forgot_password', 'true');
    sessionStorage.setItem('hired_recovery_email', 'company@example.com');
    sessionStorage.setItem('hired_otp_resend_until', String(Date.now() + 45000));
  });
  await page.goto('/reset-password');
  await expect(page.getByRole('button', { name: /Resend OTP in (4[3-5])s/ })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: /Resend OTP in (4[2-5])s/ })).toBeDisabled();
});

test('direct access to reset password without going through forgot password redirects to forgot password', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test('direct access via valid reset URL opens reset-password while preserving forgot password flow', async ({ page }) => {
  await page.goto('/reset-password?email=partner%40apexlogistics.com');
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByRole('heading', { name: 'Reset password' })).toBeVisible();
  await expect(page.locator('input[name="email"]')).toHaveValue('partner@apexlogistics.com');
  await expect(page.getByLabel('Email OTP')).toBeVisible();
  await expect(page.getByLabel('New password', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Confirm password', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset password', exact: true })).toBeVisible();
});

test('missing recovery endpoint never produces a success screen', async ({ page }) => {
  await page.route('**/api/v1/company/forgot-password', route => route.fulfill({ status: 404, json: { success: false, error: { message: 'Password recovery is unavailable.' } } }));
  await page.goto('/forgot-password');
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByRole('alert')).toHaveText('Password recovery is unavailable.');
  await expect(page.getByRole('link', { name: 'Continue to reset password' })).toHaveCount(0);
});

test('unregistered company email returns generic success to prevent account enumeration', async ({ page }) => {
  let requestSent = false;
  await page.route('**/api/v1/company/forgot-password', route => {
    requestSent = true;
    return route.fulfill({
      status: 200,
      json: {
        success: true,
        message: 'If an account exists for this email, you will receive an OTP or reset link.',
        data: {
          message: 'If an account exists for this email, you will receive an OTP or reset link.',
        },
      },
    });
  });

  await page.goto('/forgot-password');

  // Verify that the "Already have an OTP or reset token?" link is completely removed
  await expect(page.getByRole('link', { name: 'Already have an OTP or reset token?' })).toHaveCount(0);

  // Verify "Back to login" link is present
  await expect(page.getByRole('link', { name: 'Back to login' })).toBeVisible();

  // Test empty email field
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByText('Enter your company email.')).toBeVisible();
  expect(requestSent).toBe(false);

  // Test invalid email format
  await page.getByLabel('Company email').fill('invalid-email-format');
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  expect(requestSent).toBe(false);

  // Test unregistered company email
  await page.getByLabel('Company email').fill('unregistered@company.com');
  await page.getByRole('button', { name: 'Send reset instructions' }).click();

  expect(requestSent).toBe(true);
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('If an account exists for this email, you will receive an OTP or reset link.');
  await expect(page.getByRole('link', { name: 'Continue to reset password' })).toBeVisible();

  // Verify "Back to login" still works
  await page.getByRole('link', { name: 'Back to login' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

