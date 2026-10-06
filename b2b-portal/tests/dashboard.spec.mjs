import { expect, test } from '@playwright/test';

const menu = ['Company Dashboard', 'Create Order', 'My Orders', 'Order Details', 'My Trips', 'Trip Details', 'Trip Report', 'My Statements', 'Statement Details', 'My Invoices', 'Invoice Details'];
const menuGroups = [
  { label: 'Dashboard', items: ['Company Dashboard'] },
  { label: 'Orders', items: ['Create Order', 'My Orders', 'Order Details'] },
  { label: 'Trips', items: ['My Trips', 'Trip Details', 'Trip Report'] },
  { label: 'Billing', items: ['My Statements', 'Statement Details', 'My Invoices', 'Invoice Details'] },
];

async function signIn(page, name = 'Apex Logistics') {
  await page.route('**/api/v1/company/login', route => route.fulfill({ json: { success: true, data: {
    accessToken: 'test-access', refreshToken: 'test-refresh', user: { id: 1, role: 'partner', name, email: 'company@example.com' },
  } } }));
  await page.goto('/login');
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
}

test('sidebar contains exactly the requested navigation and routes each item', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const apiRequests = [];
  page.on('request', request => { if (request.url().includes('/api/')) apiRequests.push(request.url()); });
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Company navigation' });
  await expect(nav.getByRole('heading')).toHaveText(['Dashboard', 'Orders', 'Trips', 'Billing']);
  await expect(nav.locator('a')).toHaveText(menu);
  expect(await nav.locator('a svg').count()).toBe(menu.length);
  await expect(nav.getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('button', { name: 'Orders' })).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 1440, height: 768 });
  expect(await nav.evaluate(element => element.scrollHeight <= element.clientHeight)).toBe(true);
  for (const { label, items } of menuGroups) {
    const groupToggle = nav.getByRole('button', { name: label });
    if (await groupToggle.getAttribute('aria-expanded') !== 'true') await groupToggle.click();
    await expect(nav.locator(`[aria-label="${label}"] a`)).toHaveText(items);
    for (const name of items) {
      await nav.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible();
      await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    }
  }
  expect(apiRequests).toHaveLength(1); // Layout/navigation makes no new domain API requests.
});

for (const colorScheme of ['light', 'dark']) {
  for (const viewport of [{ width: 320, height: 568 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    test(`dashboard ${colorScheme} ${viewport.width}px fits and supports navigation`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await signIn(page, 'LongCompanyName'.repeat(20));
      await expect(page.locator('body')).toHaveCSS('background-color', colorScheme === 'light' ? 'rgb(248, 250, 252)' : 'rgb(11, 19, 38)');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true });
      if (viewport.width < 1024) {
        const open = page.getByRole('button', { name: 'Open navigation' });
        await open.click();
        const dialog = page.getByRole('dialog', { name: 'Company navigation' });
        await expect(dialog).toBeVisible();
        const dialogNav = dialog.getByRole('navigation');
        await expect(dialogNav.locator('a')).toHaveText(menu);
        await dialog.getByRole('button', { name: 'Close navigation' }).focus();
        await page.keyboard.press('Tab');
        await expect(dialogNav.getByRole('button', { name: 'Dashboard' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
        await expect(open).toBeFocused();
        await open.click();
        await dialogNav.getByRole('button', { name: 'Billing' }).click();
        await dialog.getByRole('link', { name: 'My Invoices', exact: true }).click();
        await expect(dialog).not.toBeVisible();
        await expect(page.getByRole('heading', { name: 'My Invoices', level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
      } else {
        await expect(page.getByRole('button', { name: 'Open navigation' })).not.toBeVisible();
        await page.getByRole('navigation').getByRole('button', { name: 'Billing' }).click();
        await page.getByRole('navigation').getByRole('link', { name: 'My Invoices', exact: true }).click();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
  }
}

test('resizing an open mobile drawer to desktop restores normal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Company Dashboard', exact: true })).toBeVisible();
});

test('profile sign-out keeps errors visible and exits only after server success', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/v1/company/logout', route => {
    attempts++;
    return route.fulfill(attempts === 1 ? { status: 503, json: { success: false } } : { json: { success: true, data: null } });
  });
  await signIn(page);
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
});

test('profile theme switch overrides system appearance and remembers the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await signIn(page);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 250, 252)');
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  const panel = page.getByRole('region', { name: 'Profile settings' });
  const themeSwitch = panel.getByRole('switch', { name: 'Dark theme' });
  await expect(themeSwitch).toHaveAttribute('aria-checked', 'false');
  await themeSwitch.click();
  await expect(themeSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 19, 38)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 19, 38)');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('hired-company-theme'))).toBe('dark');

  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Open profile settings' })).toBeFocused();
});

test('dashboard routes require company login', async ({ page }) => {
  await page.goto('/billing/invoices/details');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
});
