import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });

const user = { id: 12, company_id: 7, role: 'partner', name: 'Company account', email: 'orders@example.com' };

const testOrder = {
  id: 201,
  company_id: 7,
  pickup_location: 'Kochi Airport Terminal 2, Kerala 683572',
  drop_location: 'Infopark Phase 1, Kakkanad, Kochi 682042',
  requested_date: '2099-04-03',
  requested_time: '10:30:00',
  scheduled_at: '2099-04-03T05:00:00.000Z',
  vehicle_type: 'van',
  passenger_count: 4,
  contact_person: 'Rahul Sharma',
  contact_phone: '+91 9876543210',
  receiver_phone: '+91 9876543211',
  notes: 'Fragile delivery. Call security gate on arrival.',
  estimated_amount: 1250,
  estimated_distance_km: 28.5,
  estimated_duration_minutes: 50,
  status: 'received',
  created_at: '2026-10-12T06:00:00.000Z',
};

async function setupAuth(page) {
  await page.addInitScript(account => {
    localStorage.setItem('hired_company_token', 'order-details-test-token');
    localStorage.setItem('hired_company_refresh_token', 'order-details-test-refresh');
    localStorage.setItem('hired_company_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/v1/company/refresh', route => route.fulfill({
    json: { success: true, data: { accessToken: 'order-details-test-token', refreshToken: 'order-details-test-refresh', user } },
  }));
  await page.route('**/api/v1/company/profile', route => route.fulfill({
    json: { success: true, data: { id: 7, name: 'Acme Transport', status: 'verified' } },
  }));
}

test('clicking an order in My Orders opens its details page (COM-203 to COM-204 flow)', async ({ page }) => {
  await setupAuth(page);
  await page.route(/\/api\/v1\/company\/orders(?:\?.*)?$/, route => route.fulfill({
    json: { success: true, data: { orders: [testOrder], total: 1, page: 1, limit: 20, totalPages: 1 } },
  }));
  await page.route('**/api/v1/company/orders/201', route => route.fulfill({
    json: { success: true, data: testOrder },
  }));

  await page.goto('/orders');
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();

  // Click View Details
  await page.getByRole('link', { name: 'View Details' }).click();

  await expect(page).toHaveURL(/\/orders\/201$/);
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByText('Order Received', { exact: true })).toBeVisible();
  await expect(page.getByText(testOrder.pickup_location, { exact: true })).toBeVisible();
  await expect(page.getByText(testOrder.drop_location, { exact: true })).toBeVisible();
});

test('order details loads accurate backend information and shows clear status banner', async ({ page }) => {
  await setupAuth(page);
  const requests = [];
  await page.route('**/api/v1/company/orders/201', route => {
    requests.push({ method: route.request().method(), headers: route.request().headers(), url: route.request().url() });
    route.fulfill({ json: { success: true, data: testOrder } });
  });

  await page.goto('/orders/201');

  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByText(testOrder.pickup_location, { exact: true })).toBeVisible();
  await expect(page.getByText(testOrder.drop_location, { exact: true })).toBeVisible();
  await expect(page.getByText('Rahul Sharma', { exact: true })).toBeVisible();
  await expect(page.getByText('+91 9876543210', { exact: true })).toBeVisible();
  await expect(page.getByText('+91 9876543211', { exact: true })).toBeVisible();
  await expect(page.getByText(testOrder.notes, { exact: true })).toBeVisible();
  await expect(page.getByText('Distance: 28.5 km', { exact: true })).toBeVisible();
  await expect(page.getByText('Est. Duration: 50 mins', { exact: true })).toBeVisible();
  await expect(page.getByText('₹1250.00', { exact: true })).toBeVisible();

  expect(requests).toHaveLength(1);
  expect(requests[0].method).toBe('GET');
  expect(requests[0].headers.authorization).toBe('Bearer order-details-test-token');
});

test('displays rejection reason clearly when order is rejected', async ({ page }) => {
  await setupAuth(page);
  const rejectedOrder = {
    ...testOrder,
    status: 'rejected',
    rejection_reason: 'No drivers available in the Kakkanad delivery zone at this time.',
  };
  await page.route('**/api/v1/company/orders/201', route => route.fulfill({
    json: { success: true, data: rejectedOrder },
  }));

  await page.goto('/orders/201');

  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByText('Order Rejected', { exact: true })).toBeVisible();
  await expect(page.getByText(/No drivers available in the Kakkanad delivery zone/)).toBeVisible();
});

test('handles accepted order status properly', async ({ page }) => {
  await setupAuth(page);
  const acceptedOrder = { ...testOrder, status: 'accepted' };
  await page.route('**/api/v1/company/orders/201', route => route.fulfill({
    json: { success: true, data: acceptedOrder },
  }));

  await page.goto('/orders/201');

  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByText('Order Accepted', { exact: true })).toBeVisible();
});

test('navigation back to My Orders returns to the orders list', async ({ page }) => {
  await setupAuth(page);
  await page.route('**/api/v1/company/orders/201', route => route.fulfill({
    json: { success: true, data: testOrder },
  }));
  await page.route(/\/api\/v1\/company\/orders(?:\?.*)?$/, route => route.fulfill({
    json: { success: true, data: { orders: [testOrder], total: 1, page: 1, limit: 20, totalPages: 1 } },
  }));

  await page.goto('/orders/201');
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Back to My Orders' }).first().click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole('heading', { name: 'My Orders', exact: true })).toBeVisible();
});

test('handles order not found (404) with useful error and back link', async ({ page }) => {
  await setupAuth(page);
  await page.route('**/api/v1/company/orders/999', route => route.fulfill({
    status: 404,
    json: { success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } },
  }));

  await page.goto('/orders/999');

  await expect(page.getByRole('heading', { name: 'Order not found', exact: true })).toBeVisible();
  await expect(page.getByText(/couldn't find an order with ID #999/i)).toBeVisible();
  await page.getByRole('link', { name: 'Back to My Orders' }).click();
  await expect(page).toHaveURL(/\/orders$/);
});

test('restricts access to orders owned by another company', async ({ page }) => {
  await setupAuth(page);
  // Backend returns order belonging to company 8 (different from logged in company 7)
  const otherCompanyOrder = { ...testOrder, id: 300, company_id: 8 };
  await page.route('**/api/v1/company/orders/300', route => route.fulfill({
    json: { success: true, data: otherCompanyOrder },
  }));

  await page.goto('/orders/300');

  await expect(page.getByRole('heading', { name: 'Access restricted', exact: true })).toBeVisible();
  await expect(page.getByText(/This order belongs to another company account/)).toBeVisible();
  await expect(page.getByText(testOrder.pickup_location)).toHaveCount(0);
});

test('handles invalid order ID in route parameter', async ({ page }) => {
  await setupAuth(page);
  await page.goto('/orders/not-a-number');

  await expect(page.getByRole('heading', { name: 'Invalid order ID', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back to My Orders' }).click();
  await expect(page).toHaveURL(/\/orders$/);
});

test('handles network failure with retry button that recovers', async ({ page }) => {
  await setupAuth(page);
  let fail = true;
  await page.route('**/api/v1/company/orders/201', route => {
    if (fail) {
      route.fulfill({ status: 500, json: { success: false, error: { message: 'Internal Server Error' } } });
    } else {
      route.fulfill({ json: { success: true, data: testOrder } });
    }
  });

  await page.goto('/orders/201');

  await expect(page.getByRole('heading', { name: "Couldn't load order details", exact: true })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
});

for (const width of [360, 1440]) {
  test(`order details layout fits without overflow at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await setupAuth(page);
    await page.route('**/api/v1/company/orders/201', route => route.fulfill({
      json: { success: true, data: testOrder },
    }));

    await page.goto('/orders/201');
    await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`order-details-${width}.png`), fullPage: true });
  });
}
