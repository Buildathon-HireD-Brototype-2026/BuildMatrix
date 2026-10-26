import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata' });

const company = {
  id: 7,
  name: 'Acme Building Supplies',
  contact_name: 'Priya Sharma',
  phone: '+91 9876543210',
  email: 'accounts@acme.example',
  address: '14 Market Road, Bengaluru 560001',
  status: 'verified',
};
const session = {
  accessToken: 'orders-test-access',
  refreshToken: 'orders-test-refresh',
  user: { id: 12, company_id: 7, role: 'partner', name: 'Company account', email: company.email },
};
const pickup = 'Kochi Airport Terminal 2, Kerala 683572';
const delivery = 'Infopark Phase 1, Kochi 682042';
const schedule = { date: '2099-04-03', time: '10:30', iso: '2099-04-03T05:00:00.000Z' };
const order = {
  id: 201,
  company_id: company.id,
  pickup_location: pickup,
  drop_location: delivery,
  requested_date: schedule.date,
  requested_time: schedule.time,
  scheduled_at: schedule.iso,
  passenger_count: 1,
  status: 'received',
  created_at: '2026-10-12T06:00:00.000Z',
  updated_at: '2026-10-12T06:00:00.000Z',
};

async function mockApi(page, { profile = company, getProfile, postOrder, getOrders } = {}) {
  const requests = [];
  await page.route('**/api/v1/company/login', route => route.fulfill({ json: { success: true, data: session } }));
  await page.route('**/api/v1/company/refresh', route => route.fulfill({ json: { success: true, data: session } }));
  await page.route('**/api/v1/company/profile', route => getProfile
    ? getProfile(route)
    : route.fulfill({ json: { success: true, data: profile } }));
  await page.route('**/api/v1/geo/**', route => {
    if (route.request().url().includes('estimate-route')) {
      return route.fulfill({ json: { success: true, data: { distance_km: 15, duration_minutes: 30, source: 'osrm' } } });
    }
    return route.fulfill({ json: { success: true, data: [] } });
  });
  await page.route(/\/api\/v1\/company\/orders(?:\?.*)?$/, async route => {
    const request = route.request();
    requests.push({ method: request.method(), body: request.postDataJSON(), headers: request.headers(), url: request.url() });
    if (request.method() === 'POST' && postOrder) {
      await postOrder(route, request);
    } else if (request.method() === 'GET') {
      if (getOrders) await getOrders(route, request);
      else await route.fulfill({ json: { success: true, data: { orders: [], total: 0, page: 1, limit: 20, totalPages: 0 } } });
    } else {
      await route.fulfill({ status: 500, json: { success: false, error: { message: 'Unexpected order submission' } } });
    }
  });
  return requests;
}

async function signIn(page) {
  await page.goto('/login');
  await page.getByLabel('Company email').fill(company.email);
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in to Company Portal' }).click();
  await expect(page.getByRole('heading', { name: 'Company Dashboard' })).toBeVisible();
}

async function openCreate(page) {
  await signIn(page);
  // Direct navigation also exercises refresh-token restoration and the route's verification gate.
  await page.goto('/orders/create');
  const form = page.getByRole('form', { name: 'Create transport order' });
  await expect(form).toBeVisible();
  return form;
}

async function fillRequired(form, { pickupAddress = pickup, deliveryAddress = delivery, date = schedule.date, time = schedule.time } = {}) {
  await form.getByLabel(/^Pickup address/).fill(pickupAddress);
  await form.getByLabel(/^(Delivery address|Drop location)/).fill(deliveryAddress);
  await form.getByLabel(/^Pickup date/).fill(date);
  await form.getByLabel(/^Pickup time/).fill(time);
}

const submissions = requests => requests.filter(request => request.method === 'POST');

async function expectInlineError(field) {
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  const errorId = await field.getAttribute('aria-describedby');
  expect(errorId).toBeTruthy();
  const message = field.page().locator(`[id="${errorId.trim().split(/\s+/).at(-1)}"]`);
  await expect(message).toBeVisible();
  await expect(message).not.toHaveText('');
}

async function expectPageFits(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  for (const control of await page.getByRole('main').locator('input, select, textarea, button').all()) {
    if (!await control.isVisible()) continue;
    const bounds = await control.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  }
}

test('required inputs reject blank or whitespace values with associated field messages', async ({ page }) => {
  const requests = await mockApi(page);
  const form = await openCreate(page);
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  for (const label of [/^Pickup address/, /^(Delivery address|Drop location)/, /^Pickup date/, /^Pickup time/]) {
    await expectInlineError(form.getByLabel(label));
  }
  await fillRequired(form, { pickupAddress: '   ', deliveryAddress: '   ' });
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expectInlineError(form.getByLabel(/^Pickup address/));
  await expectInlineError(form.getByLabel(/^(Delivery address|Drop location)/));
  expect(submissions(requests)).toHaveLength(0);
});

test('past pickup schedules and non-positive or fractional passenger counts cannot submit', async ({ page }) => {
  const requests = await mockApi(page);
  const form = await openCreate(page);
  await fillRequired(form, { date: '2020-01-01' });
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expectInlineError(form.getByLabel(/^Pickup time/));
  expect(submissions(requests)).toHaveLength(0);
  await form.getByLabel(/^Pickup date/).fill(schedule.date);
  for (const count of ['0', '-1', '1.5']) {
    await form.getByLabel(/^Passenger count/).fill(count);
    await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
    await expectInlineError(form.getByLabel(/^Passenger count/));
    expect(submissions(requests)).toHaveLength(0);
  }
});

test('valid submission trims values, converts local pickup time to UTC, and displays the freshly fetched order', async ({ page }) => {
  let created = false;
  const requests = await mockApi(page, {
    postOrder: async (route, request) => {
      created = true;
      await route.fulfill({ status: 201, json: { success: true, data: { ...order, ...request.postDataJSON() } } });
    },
    getOrders: route => route.fulfill({ json: { success: true, data: { orders: created ? [order] : [], total: created ? 1 : 0, page: 1, limit: 20, totalPages: created ? 1 : 0 } } }),
  });
  const form = await openCreate(page);
  await fillRequired(form, { pickupAddress: `  ${pickup}  `, deliveryAddress: `  ${delivery}  ` });
  await expect(form.getByLabel(/Receiver phone/i)).toHaveCount(0);
  const vehicleSelect = form.getByLabel(/^Vehicle type/);
  await expect(vehicleSelect.locator('option')).toHaveText(['Sedan', 'SUV', 'Van', 'Bus', 'Truck']);
  await expect(vehicleSelect.locator('option', { hasText: /No preference/i })).toHaveCount(0);
  await vehicleSelect.selectOption('van');
  await form.getByLabel(/^Passenger count/).fill('3');
  await form.getByLabel(/^Contact person/).fill('  Priya Sharma  ');
  await form.getByLabel(/^Contact phone/).fill('  9876543210  ');
  await form.getByLabel(/^Notes/).fill('  Call before arrival.  ');
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByText(/order.*created successfully/i)).toBeVisible();
  await expect(page.getByRole('main').getByText(pickup, { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText(delivery, { exact: true })).toBeVisible();
  const posts = submissions(requests);
  expect(posts).toHaveLength(1);
  expect(posts[0].headers.authorization).toBe('Bearer orders-test-access');
  expect(posts[0].body).toEqual({
    pickup_location: pickup,
    drop_location: delivery,
    scheduled_at: schedule.iso,
    vehicle_type: 'van',
    passenger_count: 3,
    contact_person: 'Priya Sharma',
    contact_phone: '9876543210',
    notes: 'Call before arrival.',
  });
  expect(requests.findIndex(request => request.method === 'GET')).toBeGreaterThan(requests.findIndex(request => request.method === 'POST'));
  await page.reload();
  await expect(page.getByRole('main').getByText(pickup, { exact: true })).toBeVisible();
});

test('empty optional fields are omitted, and pending submission disables controls and prevents duplicates', async ({ page }) => {
  let completeRequest;
  const held = new Promise(resolve => { completeRequest = resolve; });
  const requests = await mockApi(page, {
    postOrder: async route => {
      await held;
      await route.fulfill({ status: 201, json: { success: true, data: order } });
    },
    getOrders: route => route.fulfill({ json: { success: true, data: { orders: [order], total: 1, page: 1, limit: 20, totalPages: 1 } } }),
  });
  const form = await openCreate(page);
  await fillRequired(form);
  await form.getByLabel(/^Notes/).fill('   ');
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expect.poll(() => submissions(requests).length).toBe(1);
  await expect(form.getByRole('button', { name: /submitting/i })).toBeDisabled();
  await expect(form.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
  await expect(form.getByLabel(/^Pickup address/)).toBeDisabled();
  await page.keyboard.press('Enter');
  expect(submissions(requests)).toHaveLength(1);
  expect(submissions(requests)[0].body).toEqual({ pickup_location: pickup, drop_location: delivery, scheduled_at: schedule.iso });
  completeRequest();
  await expect(page).toHaveURL(/\/orders$/);
  expect(submissions(requests)).toHaveLength(1);
});

test('backend validation messages appear beside the affected field and preserve the entire draft', async ({ page }) => {
  const backendMessage = 'pickup_location must be shorter than or equal to 500 characters';
  const requests = await mockApi(page, {
    postOrder: route => route.fulfill({ status: 400, json: { success: false, error: { code: 'VALIDATION_ERROR', message: [backendMessage] } } }),
  });
  const form = await openCreate(page);
  await fillRequired(form);
  await form.getByLabel(/^Notes/).fill('Keep this draft after rejection.');
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expectInlineError(form.getByLabel(/^Pickup address/));
  await expect(form.getByText(backendMessage, { exact: true })).toBeVisible();
  await expect(form.getByLabel(/^Pickup address/)).toHaveValue(pickup);
  await expect(form.getByLabel(/^(Delivery address|Drop location)/)).toHaveValue(delivery);
  await expect(form.getByLabel(/^Notes/)).toHaveValue('Keep this draft after rejection.');
  await expect(form.getByRole('button', { name: 'Submit Order', exact: true })).toBeEnabled();
  expect(submissions(requests)).toHaveLength(1);
});

test('network failure keeps the draft and a deliberate retry succeeds', async ({ page }) => {
  let attempts = 0;
  const requests = await mockApi(page, {
    postOrder: route => {
      attempts += 1;
      return attempts === 1 ? route.abort('failed') : route.fulfill({ status: 201, json: { success: true, data: order } });
    },
    getOrders: route => route.fulfill({ json: { success: true, data: { orders: [order], total: 1, page: 1, limit: 20, totalPages: 1 } } }),
  });
  const form = await openCreate(page);
  await fillRequired(form);
  await form.getByLabel(/^Contact person/).fill('Priya Sharma');
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByLabel(/^Pickup address/)).toHaveValue(pickup);
  await expect(form.getByLabel(/^Contact person/)).toHaveValue('Priya Sharma');
  await expect(form.getByLabel(/^Pickup date/)).toHaveValue(schedule.date);
  await expect(form.getByLabel(/^Pickup time/)).toHaveValue(schedule.time);
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByText(/order.*created successfully/i)).toBeVisible();
  expect(submissions(requests)).toHaveLength(2);
  expect(submissions(requests)[1].body).toEqual(submissions(requests)[0].body);
});

test('Cancel returns to My Orders without submitting the draft', async ({ page }) => {
  const requests = await mockApi(page);
  const form = await openCreate(page);
  await fillRequired(form);
  await form.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole('heading', { name: 'My Orders', exact: true })).toBeVisible();
  expect(submissions(requests)).toHaveLength(0);
});

test('unverified companies cannot open the order form or submit an order', async ({ page }) => {
  const requests = await mockApi(page, { profile: { ...company, status: 'under_review' } });
  await signIn(page);
  await page.goto('/orders/create');
  await expect(page.getByRole('heading', { name: /verification in progress/i })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Create transport order' })).toHaveCount(0);
  expect(submissions(requests)).toHaveLength(0);
});

test('a profile lookup failure can be retried without falsely marking the company unverified', async ({ page }) => {
  let failProfile = false;
  let finishProfile;
  const held = new Promise(resolve => { finishProfile = resolve; });
  await mockApi(page, {
    getProfile: async route => {
      if (failProfile) {
        await held;
        await route.fulfill({ status: 503, json: { success: false, error: { message: 'Verification service unavailable' } } });
      } else {
        await route.fulfill({ json: { success: true, data: company } });
      }
    },
  });
  await signIn(page);
  failProfile = true;
  await page.goto('/orders/create');
  await expect(page.getByText(/checking company verification/i)).toBeVisible();
  await expect(page.getByRole('form', { name: 'Create transport order' })).toHaveCount(0);
  finishProfile();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('form', { name: 'Create transport order' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Account Verification Required', exact: true })).toHaveCount(0);
  failProfile = false;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('form', { name: 'Create transport order' })).toBeVisible();
});

test('regression: successful 201 response with decimal strings (PostgreSQL numeric representation) succeeds without duplicate submit', async ({ page }) => {
  let created = false;
  const requests = await mockApi(page, {
    postOrder: async route => {
      created = true;
      // Simulate PostgreSQL driver returning DECIMAL columns as strings
      await route.fulfill({
        status: 201,
        json: {
          success: true,
          data: {
            ...order,
            id: 404,
            company_id: company.id,
            estimated_distance_km: '26.10',
            estimated_duration_minutes: '57',
            estimated_amount: '1500.00',
            status: 'received',
          },
        },
      });
    },
    getOrders: route => route.fulfill({
      json: {
        success: true,
        data: {
          orders: created ? [{ ...order, id: 404, estimated_distance_km: 26.1, estimated_duration_minutes: 57 }] : [],
          total: created ? 1 : 0,
          page: 1,
          limit: 20,
          totalPages: created ? 1 : 0,
        },
      },
    }),
  });

  const form = await openCreate(page);
  await fillRequired(form);
  await form.getByRole('button', { name: 'Submit Order', exact: true }).click();

  // Must navigate to /orders and display success confirmation for Order #404
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByText(/order #404 created successfully/i)).toBeVisible();

  // Exactly ONE POST request was made — confirms no duplicate second order was submitted
  const posts = submissions(requests);
  expect(posts).toHaveLength(1);
});


for (const viewport of [{ width: 360, height: 800 }, { width: 1440, height: 1000 }]) {
  test(`the order form and validation messages fit at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    const form = await openCreate(page);
    await expect(form.getByRole('button', { name: 'Submit Order', exact: true })).toBeVisible();
    await expect(form.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
    await expectPageFits(page);
    await page.screenshot({ path: testInfo.outputPath('create-order.png'), fullPage: true });
    await form.getByRole('button', { name: 'Submit Order', exact: true }).click();
    await expectInlineError(form.getByLabel(/^Pickup address/));
    await expectPageFits(page);
    await page.screenshot({ path: testInfo.outputPath('create-order-validation.png'), fullPage: true });
  });
}
