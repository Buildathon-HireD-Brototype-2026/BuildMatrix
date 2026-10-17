import { expect, test } from '@playwright/test';

async function signIn(page, name = 'Apex Logistics') {
  await page.route('**/api/v1/company/login', route =>
    route.fulfill({
      json: {
        success: true,
        data: {
          accessToken: 'test-access',
          refreshToken: 'test-refresh',
          user: { id: 1, company_id: 1, role: 'partner', name, email: 'company@example.com' },
        },
      },
    }),
  );
  await page.route('**/api/v1/company/refresh', route =>
    route.fulfill({
      json: {
        success: true,
        data: {
          accessToken: 'test-access',
          refreshToken: 'test-refresh',
          user: { id: 1, company_id: 1, role: 'partner', name, email: 'company@example.com' },
        },
      },
    }),
  );
  await page.route('**/api/v1/company/profile', route =>
    route.fulfill({
      json: {
        success: true,
        data: {
          id: 1,
          name,
          contact_name: 'Priya Sharma',
          phone: '+91 9876543210',
          email: 'company@example.com',
          address: '14 Market Road, Bengaluru 560001',
          status: 'verified',
        },
      },
    }),
  );
  await page.goto('/login');
  await page.getByLabel('Company email').fill('company@example.com');
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
}

test('/dashboard route alias redirects to /', async ({ page }) => {
  await signIn(page);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
});

test('/profile route renders company profile page with details', async ({ page }) => {
  await signIn(page, 'Apex Logistics Corporation');
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Company Profile', level: 1, exact: true })).toBeVisible();
  const profileCard = page.getByRole('region', { name: 'Company Account Information' });
  await expect(profileCard.getByText('Apex Logistics Corporation')).toBeVisible();
  await expect(profileCard.getByText('company@example.com')).toBeVisible();

  // Test back to dashboard navigation
  await page.getByRole('link', { name: 'Back to Dashboard' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
});

test('profile dropdown in Navbar links to /profile', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  const profileLink = page.getByRole('link', { name: 'Profile Settings' });
  await expect(profileLink).toBeVisible();
  await profileLink.click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { name: 'Company Profile', exact: true })).toBeVisible();
});

test('unauthenticated users visiting /dashboard and /profile are redirected to /login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login$/);
});
