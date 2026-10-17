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
  await expect(page.getByLabel('Company email')).toHaveValue('company@example.com');
  await expect(page.getByRole('radio', { name: 'Email OTP' })).toBeChecked();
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
  await page.goto('/reset-password');
  await page.getByLabel('Company email').fill('company@example.com');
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

test('emailed token is captured, removed from the URL, and sent without an OTP', async ({ page }) => {
  await page.route('**/api/v1/company/reset-password', route => {
    expect(route.request().postDataJSON()).toEqual({ email: 'company@example.com', token: 'emailed-token', newPassword: 'New-password-123', confirmPassword: 'New-password-123' });
    return route.fulfill({ json: { success: true, data: null } });
  });
  await page.goto('/reset-password?token=emailed-token&email=company%40example.com');
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByRole('radio', { name: 'Reset token' })).toBeChecked();
  await expect(page.locator('input[name="verificationCode"]')).toHaveValue('emailed-token');
  await expect(page.getByLabel('Company email')).toHaveValue('company@example.com');
  await page.getByLabel('New password', { exact: true }).fill('New-password-123');
  await page.getByLabel('Confirm password', { exact: true }).fill('New-password-123');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('reset successfully');
});

test('expired reset token stays an error and offers a fresh recovery request', async ({ page }) => {
  await page.route('**/api/v1/company/reset-password', route => route.fulfill({ status: 400, json: { success: false, error: { message: 'Reset token is invalid or expired.' } } }));
  await page.goto('/reset-password');
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByRole('radio', { name: 'Reset token' }).check();
  await page.locator('input[name="verificationCode"]').fill('expired-token');
  await page.getByLabel('New password', { exact: true }).fill('New-password-123');
  await page.getByLabel('Confirm password', { exact: true }).fill('New-password-123');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Reset token is invalid or expired.');
  await expect(page.getByRole('link', { name: 'Sign in with new password' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Expired code or link? Request a new one' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot password?' })).toBeVisible();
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

