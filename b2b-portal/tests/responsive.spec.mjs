import { expect as playwrightExpect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });
test.setTimeout(60000);
const expect = playwrightExpect.configure({ timeout: 15000 });

const user = { id: 12, company_id: 7, role: 'partner', name: 'Acme Logistics Co', email: 'partner@acme.com' };

const trip = {
  id: 301,
  trip_number: 'TRP-301',
  order_id: 201,
  order_number: 'ORD-201',
  company_id: 7,
  company_name: 'Acme Logistics Co',
  status: 'completed',
  driver_id: 4,
  driver_name: 'Rahul Sharma',
  pickup_location: 'Plot 42, Cochin Special Economic Zone, Kakkanad, Kochi, Kerala 682037, India',
  drop_location: 'Central Container Freight Station, Vallarpadam Terminal Road, Ernakulam, Kerala 682504, India',
  trip_amount: 14500,
  scheduled_at: '2026-10-20T05:00:00.000Z',
  requested_time: '10:30:00',
  start_time: '2026-10-20T05:00:00.000Z',
  end_time: '2026-10-20T06:45:00.000Z',
  created_at: '2026-10-19T06:00:00.000Z',
  estimated_distance_km: 38.5,
  estimated_duration_minutes: 85,
  vehicle_type: '20ft Multi-Axle Container',
  closing_otp: '782941',
  driver_share_percent: 30,
  driver_share_amount: 4350,
  notes: 'Fragile industrial electronics shipment. Handle with pneumatic suspension.',
};

const report = {
  trip_id: trip.id,
  trip_number: trip.trip_number,
  company_id: 7,
  status: 'completed',
  is_closed: true,
  completed_at: trip.end_time,
  driver: { id: 4, name: trip.driver_name },
  route: { pickup_location: trip.pickup_location, drop_location: trip.drop_location },
  timings: { start_time: trip.start_time, end_time: trip.end_time, actual_duration_minutes: 85 },
  financials: {
    agreed_fare: 14500,
    total_expenses: 1200,
    expenses: [
      { id: 1, expense_type: 'toll', amount: 450, description: 'National Highway Toll Plaza FASTag', receipt_url: 'https://example.com/receipt-toll.jpg' },
      { id: 2, expense_type: 'fuel', amount: 750, description: 'Refueling surcharge at IOCL pump', receipt_url: 'https://example.com/receipt-fuel.jpg' },
    ],
  },
  verification: { delivery_confirmed: true, closure_selfie_url: 'https://example.com/delivery-proof.jpg' },
  notes: 'Delivered securely to bay 4 warehouse supervisor with zero transit damage.',
};

const statement = {
  id: 201,
  company_id: 7,
  company_name: 'Acme Logistics Co',
  month: 9,
  year: 2026,
  total_trips: 4,
  total_amount: 58000,
  total_expenses: 3400,
  net_amount: 61400,
  status: 'verified',
  created_at: '2026-09-02T10:00:00.000Z',
  updated_at: '2026-09-04T12:00:00.000Z',
  trips: [
    {
      id: 301,
      trip_number: 'TRP-301',
      order_number: 'ORD-201',
      statement_trip_amount: 14500,
      trip_amount: 14500,
      status: 'completed',
      pickup_location: 'Kakkanad, Kochi, Kerala',
      drop_location: 'Vallarpadam Terminal, Kochi, Kerala',
      vehicle_type: '20ft Container',
    },
    {
      id: 302,
      trip_number: 'TRP-302',
      order_number: 'ORD-202',
      statement_trip_amount: 16500,
      trip_amount: 16500,
      status: 'completed',
      pickup_location: 'Aluva Industrial Estate, Kerala',
      drop_location: 'Coimbatore Logistics Hub, Tamil Nadu',
      vehicle_type: '32ft Multi-Axle',
    },
  ],
};

const invoice = {
  id: 401,
  company_id: 7,
  statement_id: 201,
  invoice_number: 'INV-2026-001',
  customer_id: null,
  issue_date: '2026-09-04',
  due_date: '2026-09-18',
  subtotal: 58000,
  tax_amount: 3400,
  discount: 0,
  total_amount: 61400,
  payment_status: 'paid',
  created_at: '2026-09-04T10:00:00.000Z',
  updated_at: '2026-09-04T10:00:00.000Z',
  items: [
    {
      id: 1,
      invoice_id: 401,
      description: 'September 2026 Industrial Freight & Container Haulage (4 Dispatches)',
      quantity: 1,
      unit_price: 58000,
      amount: 58000,
    },
    {
      id: 2,
      invoice_id: 401,
      description: 'Consolidated FASTag Tolls & Terminal Port Fees',
      quantity: 1,
      unit_price: 3400,
      amount: 3400,
    },
  ],
};

const success = (data) => ({ json: { success: true, data } });

async function setupAuth(page) {
  await page.addInitScript((account) => {
    localStorage.setItem('hired_company_token', 'responsive-test-token');
    localStorage.setItem('hired_company_refresh_token', 'responsive-test-refresh');
    localStorage.setItem('hired_company_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/v1/company/refresh', (route) =>
    route.fulfill(success({ accessToken: 'responsive-test-token', refreshToken: 'responsive-test-refresh', user }))
  );
  await page.route('**/api/v1/company/profile', (route) =>
    route.fulfill(success({ id: 7, name: 'Acme Logistics Co', status: 'verified' }))
  );
}

const VIEWPORTS = [
  { name: 'Mobile 360px', width: 360, height: 800 },
  { name: 'Mobile 390px (iPhone 13)', width: 390, height: 844 },
  { name: 'Tablet 768px (iPad)', width: 768, height: 1024 },
  { name: 'Desktop 1280px', width: 1280, height: 900 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Responsive suite on ${vp.name} (${vp.width}x${vp.height})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await setupAuth(page);

      // Setup default mock routes
      await page.route(/\/api\/v1\/company\/trips(?:\?.*)?$/, (route) => route.fulfill(success([trip])));
      await page.route('**/api/v1/company/trips/TRP-301', (route) => route.fulfill(success(trip)));
      await page.route('**/api/v1/company/trips/TRP-301/report', (route) => route.fulfill(success(report)));

      await page.route(/\/api\/v1\/company\/statements(?:\?.*)?$/, (route) => route.fulfill(success([statement])));
      await page.route('**/api/v1/company/statements/201', (route) => route.fulfill(success(statement)));
      await page.route('**/api/v1/company/statements/201/trips', (route) => route.fulfill(success(statement.trips)));

      await page.route(/\/api\/v1\/company\/invoices(?:\?.*)?$/, (route) => route.fulfill(success([invoice])));
      await page.route('**/api/v1/company/invoices/INV-2026-001', (route) => route.fulfill(success(invoice)));
    });

    test(`Trips List Page is responsive with no horizontal overflow`, async ({ page }) => {
      await page.goto('/trips');
      await expect(page.getByRole('heading', { name: 'Trip #TRP-301' })).toBeVisible();

      // Check document overflow
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(fits).toBe(true);
    });

    test(`Trip Details & Completed Trip Report View is responsive with no horizontal overflow`, async ({ page }) => {
      await page.goto('/trips/TRP-301');
      await expect(page.getByRole('heading', { name: 'Trip #TRP-301' })).toBeVisible();
      const reportSection = page.getByRole('region', { name: 'Trip Report' });
      await expect(reportSection.getByText('Delivery confirmed')).toBeVisible();

      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(fits).toBe(true);
    });

    test(`Statements List Page is responsive with no horizontal overflow`, async ({ page }) => {
      await page.goto('/billing/statements');
      await expect(page.getByRole('heading', { name: 'Statement #201' })).toBeVisible();

      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(fits).toBe(true);
    });

    test(`Statement Details Page with included trips table is responsive with no horizontal overflow`, async ({ page }) => {
      await page.goto('/billing/statements/201');
      await expect(page.getByRole('heading', { name: 'Statement #201' })).toBeVisible();
      await expect(page.getByText('TRP-301')).toBeVisible();

      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(fits).toBe(true);
    });

    test(`Invoices List Page is responsive with no horizontal overflow`, async ({ page }) => {
      await page.goto('/billing/invoices');
      await expect(page.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();

      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(fits).toBe(true);
    });

    test(`Invoice Details Page with items table is responsive with no horizontal overflow`, async ({ page }) => {
      await page.goto('/billing/invoices/INV-2026-001');
      await expect(page.getByRole('heading', { name: 'INV-2026-001' })).toBeVisible();
      await expect(page.getByText('September 2026 Industrial Freight')).toBeVisible();

      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(fits).toBe(true);
    });
  });
}
