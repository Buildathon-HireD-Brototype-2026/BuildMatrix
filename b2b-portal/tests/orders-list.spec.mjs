import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });

const user = { id: 12, company_id: 7, role: 'partner', name: 'Company account', email: 'orders@example.com' };
const order = {
  id: 201, company_id: 7, pickup_location: 'Kochi Airport Terminal 2, Kerala 683572',
  drop_location: 'Infopark Phase 1, Kochi 682042', requested_date: '2099-04-03', requested_time: '05:00:00',
  scheduled_at: '2099-04-03T05:00:00.000Z', passenger_count: 3, vehicle_type: 'van',
  status: 'received', notes: 'Call the reception on arrival.',
};

function listResponse(orders, page = 1, total = orders.length) {
  return { success: true, data: { orders, total, page, limit: 20, totalPages: Math.ceil(total / 20) } };
}

async function setup(page, getOrders) {
  await page.addInitScript(account => {
    localStorage.setItem('hired_company_token', 'orders-list-test-token');
    localStorage.setItem('hired_company_refresh_token', 'orders-list-test-refresh');
    localStorage.setItem('hired_company_user', JSON.stringify(account));
  }, user);
  await page.route('**/api/v1/company/refresh', route => route.fulfill({ json: {
    success: true, data: { accessToken: 'orders-list-test-token', refreshToken: 'orders-list-test-refresh', user },
  } }));
  await page.route('**/api/v1/company/profile', route => route.fulfill({ json: {
    success: true, data: { id: 7, name: 'Acme Transport', status: 'verified' },
  } }));
  const requests = [];
  await page.route(/\/api\/v1\/company\/orders(?:\?.*)?$/, async route => {
    const request = route.request();
    requests.push({ method: request.method(), url: request.url(), headers: request.headers() });
    if (request.method() === 'GET') await getOrders(route, request);
    else await route.fulfill({ status: 201, json: { success: true, data: order } });
  });
  return requests;
}

test('My Orders loads authenticated results and fetches fresh data on every return', async ({ page }) => {
  let currentOrders = [order];
  let finishLoading;
  const held = new Promise(resolve => { finishLoading = resolve; });
  const requests = await setup(page, async route => {
    await held;
    await route.fulfill({ json: listResponse(currentOrders) });
  });
  await page.goto('/orders');
  await expect(page.getByText('Loading orders...', { exact: true })).toBeVisible();
  finishLoading();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText(order.pickup_location, { exact: true })).toBeVisible();
  await page.getByText('Order notes', { exact: true }).click();
  await expect(page.getByText(order.notes, { exact: true })).toBeVisible();
  const firstCount = requests.length;
  currentOrders = [{ ...order, id: 202, pickup_location: 'Updated pickup from the server' }];
  await page.getByRole('main').getByRole('link', { name: 'Create Order', exact: true }).click();
  await page.getByRole('form', { name: 'Create transport order' }).getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Order #202', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toHaveCount(0);
  expect(requests.length).toBeGreaterThan(firstCount);
  expect(requests.every(request => request.method === 'GET')).toBe(true);
  for (const request of requests) {
    const url = new URL(request.url);
    expect(url.pathname).toBe('/api/v1/company/orders');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('limit')).toBe('20');
    expect(url.searchParams.has('company_id')).toBe(false);
    expect(request.headers.authorization).toBe('Bearer orders-list-test-token');
  }
});

test('a failed list request shows a useful error and retry displays the backend results', async ({ page }) => {
  let failing = true;
  await setup(page, route => failing
    ? route.fulfill({ status: 503, json: { success: false, error: { message: 'Unavailable' } } })
    : route.fulfill({ json: listResponse([order]) }));
  await page.goto('/orders');
  await expect(page.getByRole('heading', { name: "Couldn't load your orders", exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('temporarily unavailable');
  await expect(page.getByRole('list', { name: 'Your company orders' })).toHaveCount(0);
  failing = false;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
});

test('an empty list explains how to create the first order', async ({ page }) => {
  await setup(page, route => route.fulfill({ json: listResponse([]) }));
  await page.goto('/orders');
  await expect(page.getByRole('heading', { name: 'No orders yet', exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText('0 orders', { exact: false })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Order list pagination' })).toHaveCount(0);
  await page.getByRole('region', { name: 'No orders yet' }).getByRole('link', { name: 'Create Order', exact: true }).click();
  await expect(page.getByRole('form', { name: 'Create transport order' })).toBeVisible();
});

test('pagination loads the requested page and disables unavailable directions', async ({ page }) => {
  const firstPage = Array.from({ length: 20 }, (_, index) => ({ ...order, id: 221 - index }));
  const requests = await setup(page, (route, request) => {
    const pageNumber = Number(new URL(request.url()).searchParams.get('page'));
    return route.fulfill({ json: listResponse(pageNumber === 1 ? firstPage : [order], pageNumber, 21) });
  });
  await page.goto('/orders');
  const pagination = page.getByRole('navigation', { name: 'Order list pagination' });
  await expect(pagination.getByText('Page 1 of 2', { exact: true })).toBeVisible();
  await expect(pagination.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
  await pagination.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(pagination.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order #221', exact: true })).toHaveCount(0);
  await expect(pagination.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await pagination.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(pagination.getByText('Page 1 of 2', { exact: true })).toBeVisible();
  expect(requests.some(request => new URL(request.url).searchParams.get('page') === '2')).toBe(true);
});

test('orders from another company are rejected without displaying their details', async ({ page }) => {
  await setup(page, route => route.fulfill({ json: listResponse([{ ...order, company_id: 8, pickup_location: 'Private address from another company' }]) }));
  await page.goto('/orders');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('different company');
  await expect(page.getByText('Private address from another company', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toHaveCount(0);
});

test('success confirmation highlights only the fetched order and stays dismissed after reload', async ({ page }) => {
  let showCreatedOrder = false;
  await setup(page, route => route.fulfill({ json: listResponse(showCreatedOrder ? [order] : []) }));
  await page.goto('/orders/create');
  const form = page.getByRole('form', { name: 'Create transport order' });
  await form.getByLabel(/^Pickup address/).fill(order.pickup_location);
  await form.getByLabel(/^(Delivery address|Drop location)/).fill(order.drop_location);
  await form.getByLabel(/^Pickup date/).fill('2099-04-03');
  await form.getByLabel(/^Pickup time/).fill('10:30');
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expect(page.getByText('Order #201 created successfully.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No orders yet', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toHaveCount(0);
  await expect(page.getByText(/Your order was saved, but it is not in this page/)).toBeVisible();
  showCreatedOrder = true;
  await page.getByRole('button', { name: 'Refresh orders', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByText('Your new order is listed below.', { exact: true })).toBeVisible();
  await expect(page.getByText('Just created', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss order confirmation', exact: true }).click();
  await expect(page.getByText('Order #201 created successfully.', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Just created', { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
  await expect(page.getByText('Order #201 created successfully.', { exact: true })).toHaveCount(0);
});

for (const width of [360, 1440]) {
  test(`order cards with long addresses fit at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, route => route.fulfill({ json: listResponse([{ ...order, pickup_location: `Building ${'A'.repeat(450)}` }]) }));
    await page.goto('/orders');
    await expect(page.getByRole('heading', { name: 'Order #201', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const button of await page.getByRole('main').getByRole('button').all()) {
      const bounds = await button.boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    }
    await page.screenshot({ path: testInfo.outputPath('my-orders.png'), fullPage: true });
  });
}
