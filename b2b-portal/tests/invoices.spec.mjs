import { expect as playwrightExpect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });
test.setTimeout(60000);
const expect = playwrightExpect.configure({ timeout: 15000 });

const user = { id: 12, company_id: 7, role: 'partner', name: 'Company Account', email: 'partner@example.com' };

const invoice = {
  id: 301,
  company_id: 7,
  statement_id: 201,
  invoice_number: 'INV-2026-001',
  customer_id: null,
  issue_date: '2026-09-04',
  due_date: '2026-09-18',
  subtotal: 19800,
  tax_amount: 850,
  discount: 0,
  total_amount: 20650,
  payment_status: 'paid',
  created_at: '2026-09-04T10:00:00.000Z',
  updated_at: '2026-09-04T10:00:00.000Z',
};

const invoiceDetails = {
  ...invoice,
  statement: {
    id: 201,
    month: 9,
    year: 2026,
    status: 'verified',
    total_amount: 19800,
    net_amount: 20650,
    total_trips: 4,
  },
  items: [
    {
      id: 1,
      invoice_id: 301,
      description: 'September 2026 Freight Services (4 Completed Dispatches)',
      quantity: 1,
      unit_price: 19800,
      amount: 19800,
    },
    {
      id: 2,
      invoice_id: 301,
      description: 'FASTag Toll & Reimbursables',
      quantity: 1,
      unit_price: 850,
      amount: 850,
    },
  ],
};

const listUrl = /\/api\/v1\/company\/invoices(?:\?.*)?$/;
const detailUrl = '**/api/v1/company/invoices/INV-2026-001';
const success = data => ({ json: { success: true, data } });

async function setupAuth(page) {
  await page.addInitScript(account => {
    localStorage.setItem('hired_company_token', 'invoices-test-token');
    localStorage.setItem('hired_company_refresh_token', 'invoices-test-refresh');
    localStorage.setItem('hired_company_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/v1/company/refresh', route => route.fulfill(success({
    accessToken: 'invoices-test-token', refreshToken: 'invoices-test-refresh', user,
  })));
  await page.route('**/api/v1/company/profile', route => route.fulfill(success({ id: 7, name: 'Acme Transport', status: 'verified' })));
}

test('company invoices list displays payment information and navigates to details with line items and linked statement', async ({ page }) => {
  await setupAuth(page);
  const requests = [];
  const record = (route, data) => {
    requests.push(route.request());
    return route.fulfill(success(data));
  };

  await page.route(listUrl, route => record(route, [invoice]));
  await page.route(detailUrl, route => record(route, invoiceDetails));

  await page.goto('/billing/invoices');

  const list = page.getByRole('list', { name: 'Company invoices list' });
  await expect(list.getByRole('article')).toHaveCount(1);
  await expect(list.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();
  await expect(list.getByText('₹20,650.00')).toBeVisible();
  await expect(list.getByText('paid').first()).toBeVisible();

  await page.getByRole('link', { name: 'View details for Invoice INV-2026-001' }).click();
  await expect(page).toHaveURL(/\/billing\/invoices\/INV-2026-001$/);

  await expect(page.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();
  await expect(page.getByText('₹20,650.00').first()).toBeVisible();
  await expect(page.getByText('₹19,800.00').first()).toBeVisible();
  await expect(page.getByText('₹850.00').first()).toBeVisible();
  await expect(page.getByText('Linked Statement #201')).toBeVisible();

  const itemsSection = page.getByRole('region', { name: 'Invoice Line Items' });
  await expect(itemsSection.getByText('September 2026 Freight Services (4 Completed Dispatches)')).toBeVisible();
  await expect(itemsSection.getByText('FASTag Toll & Reimbursables')).toBeVisible();

  expect(requests.length).toBeGreaterThanOrEqual(2);
  for (const req of requests) {
    expect(req.headers().authorization).toBe('Bearer invoices-test-token');
  }
});

test('invoices list shows loading state and explains empty state when no invoices exist', async ({ page }) => {
  await setupAuth(page);
  let release;
  const held = new Promise(resolve => { release = resolve; });

  await page.route(listUrl, async route => {
    await held;
    await route.fulfill(success([]));
  });

  await page.goto('/billing/invoices');
  await expect(page.getByRole('region', { name: 'Loading invoices' })).toBeVisible();

  release();
  await expect(page.getByRole('heading', { name: 'No invoices found' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Company invoices list' })).toHaveCount(0);
});

test('invoices list recovers when retry button is clicked after error', async ({ page }) => {
  await setupAuth(page);
  let calls = 0;

  await page.route(listUrl, route => {
    calls++;
    return route.fulfill(calls === 1 ? { status: 503, json: { success: false } } : success([invoice]));
  });

  await page.goto('/billing/invoices');
  await expect(page.getByRole('heading', { name: "Couldn't load your invoices" })).toBeVisible();

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();
  expect(calls).toBe(2);
});

test('invoice details blocks cross-company invoice', async ({ page }) => {
  await setupAuth(page);
  await page.route(detailUrl, route => route.fulfill(success({ ...invoiceDetails, company_id: 99 })));

  await page.goto('/billing/invoices/INV-2026-001');
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Invoice Line Items' })).toHaveCount(0);
});

test('invoice list and details fit at 360px viewport without horizontal overflow', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await setupAuth(page);

  await page.route(listUrl, route => route.fulfill(success([invoice])));
  await page.route(detailUrl, route => route.fulfill(success(invoiceDetails)));

  await page.goto('/billing/invoices');
  await expect(page.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.getByRole('link', { name: 'View details for Invoice INV-2026-001' }).click();
  await expect(page.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.screenshot({ path: testInfo.outputPath('invoice-mobile.png'), fullPage: true });
});
