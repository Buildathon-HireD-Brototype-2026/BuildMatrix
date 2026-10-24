import { expect as playwrightExpect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });
test.setTimeout(60000);
// Lazy Vite modules can compile slowly on the shared Windows workspace.
const expect = playwrightExpect.configure({ timeout: 15000 });

const user = { id: 12, company_id: 7, role: 'partner', name: 'Company account', email: 'trips@example.com' };
const trip = {
  id: 301, trip_number: 'TRP-301', order_id: 201, order_number: 'ORD-201', company_id: 7,
  company_name: 'Acme Transport', status: 'completed', driver_id: 4, driver_name: 'Rahul Sharma',
  pickup_location: 'Kochi Airport Terminal 2, Kerala 683572', drop_location: 'Infopark Phase 1, Kochi 682042',
  trip_amount: 1250, scheduled_at: '2026-10-20T05:00:00.000Z', requested_time: '10:30:00',
  start_time: '2026-10-20T05:00:00.000Z', end_time: '2026-10-20T06:05:00.000Z',
  created_at: '2026-10-19T06:00:00.000Z', estimated_distance_km: 28.5, estimated_duration_minutes: 60,
  vehicle_type: 'Van', notes: 'Call the security gate on arrival.',
};
const report = {
  trip_id: trip.id, trip_number: trip.trip_number, company_id: 7, status: 'completed', is_closed: true,
  completed_at: trip.end_time,
  driver: { id: 4, name: trip.driver_name },
  route: { pickup_location: trip.pickup_location, drop_location: trip.drop_location },
  timings: { start_time: trip.start_time, end_time: trip.end_time, actual_duration_minutes: 65 },
  financials: {
    agreed_fare: 1250, total_expenses: 150,
    expenses: [{ id: 8, expense_type: 'toll', amount: 150, description: 'Airport toll', receipt_url: 'https://example.com/toll.jpg' }],
  },
  verification: { delivery_confirmed: true, closure_selfie_url: 'https://example.com/delivery.jpg' },
  notes: 'Delivery completed and accepted by the recipient.',
};
const listUrl = /\/api\/v1\/company\/trips(?:\?.*)?$/;
const detailUrl = '**/api/v1/company/trips/TRP-301';
const reportUrl = '**/api/v1/company/trips/TRP-301/report';
const success = data => ({ json: { success: true, data } });

async function setupAuth(page) {
  await page.addInitScript(account => {
    localStorage.setItem('hired_company_token', 'trips-test-token');
    localStorage.setItem('hired_company_refresh_token', 'trips-test-refresh');
    localStorage.setItem('hired_company_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/v1/company/refresh', route => route.fulfill(success({
    accessToken: 'trips-test-token', refreshToken: 'trips-test-refresh', user,
  })));
  await page.route('**/api/v1/company/profile', route => route.fulfill(success({ id: 7, name: 'Acme Transport', status: 'verified' })));
}

test('completed trips open accurate details and report through authenticated company APIs', async ({ page }) => {
  await setupAuth(page);
  const requests = [];
  const record = (route, data) => {
    requests.push(route.request());
    return route.fulfill(success(data));
  };
  await page.route(listUrl, route => record(route, [trip, { ...trip, id: 302, trip_number: 'TRP-302', status: 'ongoing' }]));
  await page.route(detailUrl, route => record(route, trip));
  await page.route(reportUrl, route => record(route, report));
  await page.goto('/trips');
  const list = page.getByRole('list', { name: 'Company trips list' });
  await expect(list.getByRole('article')).toHaveCount(2);
  await page.getByRole('tab', { name: /^Completed/ }).click();
  await expect(list.getByRole('article')).toHaveCount(1);
  await expect(list.getByText(trip.driver_name, { exact: true })).toBeVisible();
  await expect(list.getByText(trip.pickup_location, { exact: true })).toBeVisible();
  await expect(list.getByText(trip.drop_location, { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'View details for Trip #TRP-301', exact: true }).click();
  await expect(page).toHaveURL(/\/trips\/TRP-301$/);
  await expect(page.getByRole('heading', { name: 'Trip #TRP-301', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Assigned Driver & Vehicle' }).getByText(trip.driver_name, { exact: true })).toBeVisible();
  const panel = page.getByRole('region', { name: 'Trip Report', exact: true });
  await expect(panel.getByText('Delivery confirmed', { exact: true })).toBeVisible();
  for (const text of [trip.trip_number, trip.driver_name, trip.pickup_location, trip.drop_location, '65 minutes', report.notes, 'Airport toll']) {
    await expect(panel.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(panel.getByText('₹1,250.00', { exact: true })).toBeVisible();
  await expect(panel.getByText('₹150.00', { exact: true })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'View receipt' })).toHaveAttribute('href', 'https://example.com/toll.jpg');
  await expect(panel.getByRole('link', { name: 'View delivery proof' })).toHaveAttribute('href', 'https://example.com/delivery.jpg');
  expect(requests).toHaveLength(3);
  for (const request of requests) {
    expect(request.method()).toBe('GET');
    expect(request.headers().authorization).toBe('Bearer trips-test-token');
    expect(new URL(request.url()).searchParams.has('company_id')).toBe(false);
  }
});

test('trip list loading is visible until the response arrives and empty results explain the state', async ({ page }) => {
  await setupAuth(page);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route(listUrl, async route => { await held; await route.fulfill(success([])); });
  await page.goto('/trips');
  await expect(page.getByRole('region', { name: 'Loading trips' })).toBeVisible();
  release();
  await expect(page.getByRole('heading', { name: 'No trips found', exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Company trips list' })).toHaveCount(0);
});

test('trip report navigation opens the completed trips filter', async ({ page }) => {
  await setupAuth(page);
  await page.route(listUrl, route => route.fulfill(success([
    trip, { ...trip, id: 302, trip_number: 'TRP-302', status: 'ongoing' },
  ])));
  await page.goto('/trips/report');
  await expect(page).toHaveURL(/\/trips\?status=completed$/);
  await expect(page.getByRole('tab', { name: /^Completed/ })).toHaveAttribute('aria-selected', 'true');
  const list = page.getByRole('list', { name: 'Company trips list' });
  await expect(list.getByRole('article')).toHaveCount(1);
  await expect(list.getByRole('heading', { name: 'Trip #TRP-301', exact: true })).toBeVisible();
  await expect(list.getByRole('heading', { name: 'Trip #TRP-302', exact: true })).toHaveCount(0);
});

test('trip list errors recover when the company retries', async ({ page }) => {
  await setupAuth(page);
  let calls = 0;
  await page.route(listUrl, route => route.fulfill(++calls === 1
    ? { status: 503, json: { success: false } } : success([trip])));
  await page.goto('/trips');
  await expect(page.getByRole('heading', { name: "Couldn't load your trips", exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('temporarily unavailable');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Trip #TRP-301', exact: true })).toBeVisible();
  expect(calls).toBe(2);
});

test('trip details and report show separate loading states before recovering from a report error', async ({ page }) => {
  await setupAuth(page);
  let releaseDetails;
  let releaseReport;
  const heldDetails = new Promise(resolve => { releaseDetails = resolve; });
  const heldReport = new Promise(resolve => { releaseReport = resolve; });
  let reportCalls = 0;
  await page.route(detailUrl, async route => { await heldDetails; await route.fulfill(success(trip)); });
  await page.route(reportUrl, async route => {
    reportCalls++;
    await heldReport;
    await route.fulfill(reportCalls === 1 ? { status: 503, json: { success: false } } : success(report));
  });
  await page.goto('/trips/TRP-301');
  await expect(page.getByRole('region', { name: 'Loading trip details' })).toBeVisible();
  releaseDetails();
  const panel = page.getByRole('region', { name: 'Trip Report', exact: true });
  await expect(panel.getByRole('status')).toHaveText('Loading trip report...');
  await expect(page.getByRole('heading', { name: 'Trip #TRP-301', exact: true })).toBeVisible();
  releaseReport();
  await expect(panel.getByRole('alert')).toContainText("Couldn't load trip report");
  await expect(panel.getByRole('alert')).toContainText('temporarily unavailable');
  await panel.getByRole('button', { name: 'Retry report', exact: true }).click();
  await expect(panel.getByText('Delivery confirmed', { exact: true })).toBeVisible();
  expect(reportCalls).toBe(2);
});

test('a completed trip with a pending report can refresh it when available', async ({ page }) => {
  await setupAuth(page);
  let reportCalls = 0;
  await page.route(detailUrl, route => route.fulfill(success(trip)));
  await page.route(reportUrl, route => route.fulfill(success(++reportCalls === 1
    ? { trip_id: trip.id, trip_number: trip.trip_number, is_closed: false, message: 'Trip report is being prepared.' }
    : report)));
  await page.goto('/trips/TRP-301');
  const panel = page.getByRole('region', { name: 'Trip Report', exact: true });
  await expect(panel.getByText('Trip report is being prepared.', { exact: true })).toBeVisible();
  await expect(panel.getByText('Delivery confirmed', { exact: true })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Refresh report', exact: true }).click();
  await expect(panel.getByText('Delivery confirmed', { exact: true })).toBeVisible();
  expect(reportCalls).toBe(2);
});

test('ongoing trips explain report availability without requesting a completed report', async ({ page }) => {
  await setupAuth(page);
  let reportCalls = 0;
  await page.route(detailUrl, route => route.fulfill(success({ ...trip, status: 'ongoing', end_time: null })));
  await page.route(reportUrl, route => { reportCalls++; return route.fulfill(success(report)); });
  await page.goto('/trips/TRP-301');
  await expect(page.getByRole('region', { name: 'Trip Report', exact: true })).toContainText('Trip report is available after completion.');
  await expect(page.getByText('Ongoing', { exact: true })).toBeVisible();
  expect(reportCalls).toBe(0);
});

test('details retry recovers from a server failure', async ({ page }) => {
  await setupAuth(page);
  let calls = 0;
  await page.route(detailUrl, route => route.fulfill(++calls === 1
    ? { status: 503, json: { success: false } } : success(trip)));
  await page.route(reportUrl, route => route.fulfill(success(report)));
  await page.goto('/trips/TRP-301');
  await expect(page.getByRole('heading', { name: "Couldn't load trip details", exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Trip #TRP-301', exact: true })).toBeVisible();
  expect(calls).toBe(2);
});

test('cross-company trip details are rejected before their report is requested', async ({ page }) => {
  await setupAuth(page);
  let reportCalls = 0;
  await page.route(detailUrl, route => route.fulfill(success({ ...trip, company_id: 8, pickup_location: 'Private company address' })));
  await page.route(reportUrl, route => { reportCalls++; return route.fulfill(success(report)); });
  await page.goto('/trips/TRP-301');
  await expect(page.getByRole('heading', { name: 'Access restricted', exact: true })).toBeVisible();
  await expect(page.getByText('Private company address', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Trip Report', exact: true })).toHaveCount(0);
  expect(reportCalls).toBe(0);
});

test('a cross-company report never displays private report content', async ({ page }) => {
  await setupAuth(page);
  await page.route(detailUrl, route => route.fulfill(success(trip)));
  await page.route(reportUrl, route => route.fulfill(success({ ...report, company_id: 8, notes: 'Private report notes' })));
  await page.goto('/trips/TRP-301');
  await expect(page.getByRole('region', { name: 'Trip Report', exact: true }).getByRole('alert')).toContainText('unavailable for your company');
  await expect(page.getByText('Private report notes', { exact: true })).toHaveCount(0);
});

test('completed trip list and report fit at 360px with long addresses', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await setupAuth(page);
  const longAddress = `Airport building ${'A'.repeat(180)}`;
  await page.route(listUrl, route => route.fulfill(success([{ ...trip, pickup_location: longAddress }])));
  await page.route(detailUrl, route => route.fulfill(success({ ...trip, pickup_location: longAddress })));
  await page.route(reportUrl, route => route.fulfill(success({ ...report, route: { ...report.route, pickup_location: longAddress } })));
  await page.goto('/trips');
  await expect(page.getByRole('heading', { name: 'Trip #TRP-301', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole('link', { name: 'View details for Trip #TRP-301', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Trip Report', exact: true }).getByText('Delivery confirmed', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('completed-trip-mobile.png'), fullPage: true });
});
