import { expect as playwrightExpect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });
test.setTimeout(60000);
const expect = playwrightExpect.configure({ timeout: 15000 });

const user = { id: 12, company_id: 7, role: 'partner', name: 'Company Account', email: 'partner@example.com' };

const statement = {
  id: 201,
  company_id: 7,
  company_name: 'Acme Transport',
  month: 9,
  year: 2026,
  total_trips: 3,
  total_amount: 14500,
  total_expenses: 1200,
  net_amount: 15700,
  status: 'verified',
  created_at: '2026-09-02T10:00:00.000Z',
  updated_at: '2026-09-04T12:00:00.000Z',
};

const statementTrips = [
  {
    id: 101,
    trip_number: 'TRP-101',
    order_number: 'ORD-101',
    statement_trip_amount: 5000,
    trip_amount: 5000,
    status: 'completed',
    pickup_location: 'Kochi Marine Drive, Kerala',
    drop_location: 'Aluva Logistics Park, Kochi',
    vehicle_type: '14ft Truck',
  },
  {
    id: 102,
    trip_number: 'TRP-102',
    order_number: 'ORD-102',
    statement_trip_amount: 9500,
    trip_amount: 9500,
    status: 'completed',
    pickup_location: 'Infopark Kochi, Kerala',
    drop_location: 'Thrissur Central Depot, Kerala',
    vehicle_type: 'Container 20ft',
  },
];

const statementDetails = {
  ...statement,
  trips: statementTrips,
  verifications: [],
};

const listUrl = /\/api\/v1\/company\/statements(?:\?.*)?$/;
const detailUrl = '**/api/v1/company/statements/201';
const tripsUrl = '**/api/v1/company/statements/201/trips';
const success = data => ({ json: { success: true, data } });

async function setupAuth(page) {
  await page.addInitScript(account => {
    localStorage.setItem('hired_company_token', 'statements-test-token');
    localStorage.setItem('hired_company_refresh_token', 'statements-test-refresh');
    localStorage.setItem('hired_company_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/v1/company/refresh', route => route.fulfill(success({
    accessToken: 'statements-test-token', refreshToken: 'statements-test-refresh', user,
  })));
  await page.route('**/api/v1/company/profile', route => route.fulfill(success({ id: 7, name: 'Acme Transport', status: 'verified' })));
}

test('company statements list loads verified statements and navigates to details with included trips', async ({ page }) => {
  await setupAuth(page);
  const requests = [];
  const record = (route, data) => {
    requests.push(route.request());
    return route.fulfill(success(data));
  };

  await page.route(listUrl, route => record(route, [statement]));
  await page.route(detailUrl, route => record(route, statementDetails));
  await page.route(tripsUrl, route => record(route, statementTrips));

  await page.goto('/billing/statements');

  const list = page.getByRole('list', { name: 'Company statements list' });
  await expect(list.getByRole('article')).toHaveCount(1);
  await expect(list.getByRole('heading', { name: 'Statement #201' })).toBeVisible();
  await expect(list.getByText('September 2026', { exact: true })).toBeVisible();
  await expect(list.getByText('₹15,700.00')).toBeVisible();
  await expect(list.getByText('verified', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'View details for Statement #201' }).click();
  await expect(page).toHaveURL(/\/billing\/statements\/201$/);

  await expect(page.getByRole('heading', { name: 'Statement #201' })).toBeVisible();
  await expect(page.getByText('September 2026', { exact: true })).toBeVisible();
  await expect(page.getByText('₹15,700.00')).toBeVisible();
  await expect(page.getByText('₹14,500.00')).toBeVisible();
  await expect(page.getByText('₹1,200.00')).toBeVisible();

  const tripsSection = page.getByRole('region', { name: 'Included Trips in Statement' });
  await expect(tripsSection.getByText('TRP-101')).toBeVisible();
  await expect(tripsSection.getByText('TRP-102')).toBeVisible();
  await expect(tripsSection.getByText('Kochi Marine Drive, Kerala')).toBeVisible();

  expect(requests.length).toBeGreaterThanOrEqual(2);
  for (const req of requests) {
    expect(req.headers().authorization).toBe('Bearer statements-test-token');
  }
});

test('statements list shows loading state and explains empty state when no verified statements exist', async ({ page }) => {
  await setupAuth(page);
  let release;
  const held = new Promise(resolve => { release = resolve; });

  await page.route(listUrl, async route => {
    await held;
    await route.fulfill(success([]));
  });

  await page.goto('/billing/statements');
  await expect(page.getByRole('region', { name: 'Loading statements' })).toBeVisible();

  release();
  await expect(page.getByRole('heading', { name: 'No statements found' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Company statements list' })).toHaveCount(0);
});

test('statements list recovers when retry button is clicked after error', async ({ page }) => {
  await setupAuth(page);
  let calls = 0;

  await page.route(listUrl, route => {
    calls++;
    return route.fulfill(calls === 1 ? { status: 503, json: { success: false } } : success([statement]));
  });

  await page.goto('/billing/statements');
  await expect(page.getByRole('heading', { name: "Couldn't load your statements" })).toBeVisible();

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Statement #201' })).toBeVisible();
  expect(calls).toBe(2);
});

test('statement details blocks unverified statement and displays access restricted', async ({ page }) => {
  await setupAuth(page);
  await page.route(detailUrl, route => route.fulfill(success({ ...statementDetails, status: 'pending_second_verification' })));

  await page.goto('/billing/statements/201');
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Included Trips in Statement' })).toHaveCount(0);
});

test('statement details blocks cross-company statement', async ({ page }) => {
  await setupAuth(page);
  await page.route(detailUrl, route => route.fulfill(success({ ...statementDetails, company_id: 99 })));

  await page.goto('/billing/statements/201');
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Included Trips in Statement' })).toHaveCount(0);
});

test('statement list and details fit at 360px viewport without horizontal overflow', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await setupAuth(page);

  await page.route(listUrl, route => route.fulfill(success([statement])));
  await page.route(detailUrl, route => route.fulfill(success(statementDetails)));

  await page.goto('/billing/statements');
  await expect(page.getByRole('heading', { name: 'Statement #201' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.getByRole('link', { name: 'View details for Statement #201' }).click();
  await expect(page.getByRole('heading', { name: 'Statement #201' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.screenshot({ path: testInfo.outputPath('statement-mobile.png'), fullPage: true });
});
