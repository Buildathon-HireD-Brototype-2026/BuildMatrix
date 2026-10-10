import { expect, test } from '@playwright/test';

const profileUrl = '**/api/v1/company/profile';
const company = {
  id: 7,
  name: 'Acme Building Supplies',
  contact_name: 'Priya Sharma',
  phone: '+91 9876543210',
  email: 'accounts@acme.example',
  address: '14 Market Road, Bengaluru 560001',
  status: 'active',
};
const partner = { id: 12, company_id: 7, role: 'partner', name: 'Company account', email: 'accounts@acme.example' };

async function signIn(page, user = partner) {
  await page.route('**/api/v1/company/login', route => route.fulfill({
    json: { success: true, data: { accessToken: 'profile-test-access', refreshToken: 'profile-test-refresh', user } },
  }));
  await page.goto('/login');
  await page.getByLabel('Company email').fill('accounts@acme.example');
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
}

async function openProfile(page) {
  await page.getByRole('button', { name: 'Open profile settings' }).click();
  await page.getByRole('region', { name: 'Profile settings' }).getByRole('link', { name: 'Company Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { name: 'Company Profile', exact: true })).toBeVisible();
}

async function mockProfile(page, { data = company, patch } = {}) {
  const requests = [];
  await page.route(profileUrl, async route => {
    const request = route.request();
    requests.push({ method: request.method(), headers: request.headers(), body: request.postDataJSON(), url: request.url() });
    if (request.method() === 'GET') {
      await route.fulfill({ json: { success: true, data } });
    } else if (request.method() === 'PATCH' && patch) {
      await patch(route, request);
    } else {
      await route.fulfill({ status: 405, json: { success: false, error: { message: 'Unexpected profile mutation' } } });
    }
  });
  return requests;
}

async function startEditing(page) {
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  const form = page.getByRole('form', { name: 'Edit company profile' });
  await expect(form).toBeVisible();
  return form;
}

async function expectPageFits(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const controls = page.getByRole('main').locator('input, textarea, button');
  for (const control of await controls.all()) {
    if (!await control.isVisible()) continue;
    const bounds = await control.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  }
}

test('company profile displays the authenticated company and sends its bearer token', async ({ page }) => {
  const requests = await mockProfile(page);
  const adminRequests = [];
  page.on('request', request => { if (request.url().includes('/admin/companies')) adminRequests.push(request.url()); });
  await signIn(page);
  await openProfile(page);
  const main = page.getByRole('main');
  for (const value of [company.name, company.contact_name, company.phone, company.email, company.address]) {
    await expect(main.getByRole('region', { name: 'Company details' }).getByText(value, { exact: true })).toBeVisible();
  }
  await expect(main.getByText('Active', { exact: true })).toBeVisible();
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every(request => request.method === 'GET' && request.headers.authorization === 'Bearer profile-test-access')).toBe(true);
  expect(requests.every(request => new URL(request.url).pathname === '/api/v1/company/profile' && !new URL(request.url).search)).toBe(true);
  expect(adminRequests).toEqual([]);
});

test('editing submits only changed editable fields and displays the saved profile', async ({ page }) => {
  const requests = await mockProfile(page, {
    patch: (route, request) => route.fulfill({ json: { success: true, data: { ...company, ...request.postDataJSON() } } }),
  });
  await signIn(page);
  await openProfile(page);
  const form = await startEditing(page);
  await expect(form.getByLabel('Company name', { exact: true })).toHaveValue(company.name);
  await expect(form.getByLabel('Contact person', { exact: true })).toHaveValue(company.contact_name);
  await expect(form.getByLabel('Phone', { exact: true })).toHaveValue(company.phone);
  await expect(form.getByLabel('Address', { exact: true })).toHaveValue(company.address);
  await expect(form.locator('input[name="email"], input[name="status"], select[name="status"]')).toHaveCount(0);
  await form.getByLabel('Company name', { exact: true }).fill('  Acme Construction  ');
  await form.getByLabel('Address', { exact: true }).fill('  22 New Road, Bengaluru 560002  ');
  await form.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText(/^Profile updated successfully\.?$/)).toBeVisible();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: 'Acme Construction', exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText('22 New Road, Bengaluru 560002', { exact: true })).toBeVisible();
  const patches = requests.filter(request => request.method === 'PATCH');
  expect(patches).toHaveLength(1);
  expect(patches[0].body).toEqual({ name: 'Acme Construction', address: '22 New Road, Bengaluru 560002' });
  expect(patches[0].headers.authorization).toBe('Bearer profile-test-access');
});

test('validation blocks blank names, invalid phones and clearing existing optional fields', async ({ page }) => {
  const requests = await mockProfile(page);
  await signIn(page);
  await openProfile(page);
  const form = await startEditing(page);
  for (const [label, invalid, original] of [
    ['Company name', '   ', company.name],
    ['Phone', 'not-a-phone', company.phone],
    ['Contact person', '', company.contact_name],
    ['Phone', '', company.phone],
    ['Address', '', company.address],
  ]) {
    const field = form.getByLabel(label, { exact: true });
    await field.fill(invalid);
    await form.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(form.getByRole('alert').first()).toBeVisible();
    expect(requests.filter(request => request.method === 'PATCH')).toHaveLength(0);
    await field.fill(original);
  }
});

test('cancel discards the draft without changing the displayed company', async ({ page }) => {
  const requests = await mockProfile(page);
  await signIn(page);
  await openProfile(page);
  const form = await startEditing(page);
  await form.getByLabel('Company name', { exact: true }).fill('Discard this name');
  await form.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: company.name, exact: true })).toBeVisible();
  expect(requests.filter(request => request.method === 'PATCH')).toHaveLength(0);
  const reopened = await startEditing(page);
  await expect(reopened.getByLabel('Company name', { exact: true })).toHaveValue(company.name);
});

test('a failed update keeps the draft and can be retried successfully', async ({ page }) => {
  let attempts = 0;
  await mockProfile(page, {
    patch: (route, request) => {
      attempts += 1;
      return attempts === 1
        ? route.fulfill({ status: 422, json: { success: false, error: { message: 'Unable to update the company. Please retry.' } } })
        : route.fulfill({ json: { success: true, data: { ...company, ...request.postDataJSON() } } });
    },
  });
  await signIn(page);
  await openProfile(page);
  const form = await startEditing(page);
  await form.getByLabel('Contact person', { exact: true }).fill('Ravi Kumar');
  await form.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(form.getByRole('alert').filter({ hasText: 'Unable to update' })).toBeVisible();
  await expect(form.getByLabel('Contact person', { exact: true })).toHaveValue('Ravi Kumar');
  await form.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText(/^Profile updated successfully\.?$/)).toBeVisible();
  await expect(page.getByRole('main').getByText('Ravi Kumar', { exact: true })).toBeVisible();
  expect(attempts).toBe(2);
});

test('loading, request failure and retry are visible without stale company details', async ({ page }) => {
  let finishRequest;
  const held = new Promise(resolve => { finishRequest = resolve; });
  let attempts = 0;
  let retrySucceeds = false;
  await page.route(profileUrl, async route => {
    attempts += 1;
    if (!retrySucceeds) {
      await held;
      await route.fulfill({ status: 503, json: { success: false, error: { message: 'Temporarily unavailable' } } });
    } else {
      await route.fulfill({ json: { success: true, data: company } });
    }
  });
  await signIn(page);
  await openProfile(page);
  await expect(page.getByText('Loading company profile…', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Profile', exact: true })).toHaveCount(0);
  finishRequest();
  await expect(page.getByRole('alert')).toBeVisible();
  retrySucceeds = true;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('main').getByRole('heading', { name: company.name, exact: true })).toBeVisible();
  expect(attempts).toBeGreaterThanOrEqual(2);
});

for (const status of [200, 404]) {
  test(`an empty ${status} response shows the missing-profile state`, async ({ page }) => {
    await page.route(profileUrl, route => route.fulfill({
      status,
      json: status === 200 ? { success: true, data: null } : { success: false, error: { message: 'Company not found' } },
    }));
    await signIn(page);
    await openProfile(page);
    await expect(page.getByText('No company profile found', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit Profile', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try again', exact: true })).toBeVisible();
  });
}

test('an anonymous profile visit returns to login without requesting company data', async ({ page }) => {
  const requests = await mockProfile(page);
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Company Login' })).toBeVisible();
  expect(requests).toHaveLength(0);
});

for (const [description, user] of [
  ['an admin account', { ...partner, role: 'admin' }],
  ['a partner without a company ID', { ...partner, company_id: undefined }],
]) {
  test(`${description} cannot request or edit a company profile`, async ({ page }) => {
    const requests = await mockProfile(page);
    await signIn(page, user);
    await openProfile(page);
    await expect(page.getByRole('heading', { name: 'Company profile unavailable' })).toBeVisible();
    await expect(page.getByRole('main').getByText(company.name, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit Profile', exact: true })).toHaveCount(0);
    expect(requests).toHaveLength(0);
  });
}

test('a mismatched company response never reveals another company or permits editing', async ({ page }) => {
  const privateCompany = { ...company, id: 8, name: 'Other private company', email: 'private@other.example' };
  const requests = await mockProfile(page, { data: privateCompany });
  await signIn(page);
  await openProfile(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText(privateCompany.name, { exact: true })).toHaveCount(0);
  await expect(page.getByText(privateCompany.email, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit Profile', exact: true })).toHaveCount(0);
  expect(requests.every(request => request.method === 'GET')).toBe(true);
});

for (const colorScheme of ['light', 'dark']) {
  for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
    test(`${colorScheme} ${viewport.width}px profile details and edit form fit the viewport`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      const longCompany = {
        ...company,
        name: 'BuildingSupplies'.repeat(12),
        contact_name: 'LongContactName'.repeat(10),
        email: `${'company'.repeat(20)}@example.com`,
        address: `IndustrialEstate${'LongAddress'.repeat(25)}`,
      };
      await mockProfile(page, { data: longCompany });
      await signIn(page);
      await openProfile(page);
      await expect(page.getByRole('main').getByRole('heading', { name: longCompany.name, exact: true })).toBeVisible();
      await expectPageFits(page);
      await page.screenshot({ path: testInfo.outputPath('profile.png'), fullPage: true });
      await startEditing(page);
      await expectPageFits(page);
      await page.screenshot({ path: testInfo.outputPath('profile-edit.png'), fullPage: true });
    });
  }
}
