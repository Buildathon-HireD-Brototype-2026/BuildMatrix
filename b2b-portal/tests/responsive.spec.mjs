import { expect, test } from '@playwright/test';

const sizes = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 }, // Landscape phone.
  { width: 390, height: 320 }, // Reduced viewport when an on-screen keyboard opens.
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 },
];

async function expectLayoutFits(page) {
  const layout = await page.evaluate(() => {
    const card = document.querySelector('.auth-card');
    const bounds = card.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const overflowing = [...card.querySelectorAll('input, button, a, h1, p, footer, [role="alert"], [role="status"]')]
      .filter(element => {
        const rect = element.getBoundingClientRect();
        return rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
      }).map(element => element.tagName);
    return {
      pageFits: document.documentElement.scrollWidth <= width,
      cardFits: bounds.left >= 0 && bounds.right <= width && card.scrollWidth <= card.clientWidth,
      topReachable: bounds.top + window.scrollY >= 0,
      overflowing,
    };
  });
  expect(layout).toEqual({ pageFits: true, cardFits: true, topReachable: true, overflowing: [] });
}

for (const colorScheme of ['light', 'dark']) {
  for (const size of sizes) {
    test(`${colorScheme} ${size.width}x${size.height}: login and recovery fit`, async ({ page }, testInfo) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme });
      await page.goto('/login');
      await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
      await expect(page.locator('body')).toHaveCSS('background-color', colorScheme === 'light' ? 'rgb(248, 250, 252)' : 'rgb(11, 19, 38)');
      await expectLayoutFits(page);
      const email = page.getByLabel('Company email');
      await expect(email).toHaveCSS('font-size', '16px');
      const toggle = page.getByRole('button', { name: 'Show password' });
      const bounds = await toggle.boundingBox();
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      await page.getByLabel('Password', { exact: true }).fill('test-password');
      await toggle.click();
      await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
      if ([320, 768, 1440].includes(size.width)) {
        await page.screenshot({ path: testInfo.outputPath('login.png'), fullPage: true });
      }
      await page.getByRole('link', { name: 'Forgot password?' }).click();
      await expect(page.getByRole('heading', { name: 'Forgot password?' })).toBeVisible();
      await expectLayoutFits(page);
      await page.getByRole('link', { name: 'Already have an OTP or reset token?' }).click();
      await expect(page.getByRole('heading', { name: 'Reset password', exact: true })).toBeVisible();
      await expectLayoutFits(page);
      await page.getByRole('button', { name: 'Reset password', exact: true }).click();
      await expect(page.getByLabel('Company email')).toBeFocused();
      await expectLayoutFits(page);
      await page.getByRole('link', { name: 'Back to login' }).click();
      await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
    });
  }
}

test('narrow phone: long error, loading, and account text stay inside the card', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/login');
  await page.route('**/api/v1/company/login', route => route.fulfill({ status: 401, json: { success: false, error: { message: `Unable to sign in. ${'LongErrorDetail'.repeat(25)}` } } }));
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expectLayoutFits(page);
  await page.unroute('**/api/v1/company/login');
  let finishRequest;
  const requestHeld = new Promise(resolve => { finishRequest = resolve; });
  await page.route('**/api/v1/company/login', async route => {
    await requestHeld;
    await route.fulfill({ json: { success: true, data: {
      accessToken: 'test-access', refreshToken: 'test-refresh',
      user: { id: 1, role: 'partner', name: 'LongCompanyName'.repeat(15), email: `${'company'.repeat(15)}@example.com` },
    } } });
  });
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
  await expectLayoutFits(page);
  finishRequest();
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  const profilePanel = page.getByRole('region', { name: 'Profile settings' });
  await expect(profilePanel).toBeVisible();
  await expect(profilePanel.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(profilePanel.getByRole('switch', { name: 'Dark theme' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
});

test('narrow phone: recovery success wraps and stays reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route('**/api/v1/company/forgot-password', route => route.fulfill({ json: { success: true, data: null } }));
  await page.goto('/forgot-password');
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByRole('button', { name: 'Send reset instructions' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await expectLayoutFits(page);
  await page.getByRole('link', { name: 'Back to login' }).click();
  await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
});

test('system theme changes live and enlarged text reflows', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/login');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 250, 252)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 19, 38)');
  await page.evaluate(() => {
    const elements = [...document.querySelectorAll('.auth-card, .auth-card *')];
    const sizes = elements.map(element => parseFloat(getComputedStyle(element).fontSize));
    elements.forEach((element, i) => { element.style.fontSize = `${sizes[i] * 2}px`; });
  });
  await expectLayoutFits(page);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot password?' })).toBeVisible();
});
