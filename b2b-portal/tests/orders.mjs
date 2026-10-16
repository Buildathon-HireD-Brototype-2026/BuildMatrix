import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Match the company's local-time entry flow while keeping the expected UTC payload deterministic.
const originalTimeZone = process.env.TZ;
process.env.TZ = 'Asia/Kolkata';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { companyOrdersService } = await server.ssrLoadModule('/src/features/orders/services/companyOrders.service.ts');
  const { initialOrderValues, localPickupDate, orderSchema, toOrderRequest } = await server.ssrLoadModule('/src/features/orders/order.schema.ts');
  const { orderSubmissionError } = await server.ssrLoadModule('/src/features/orders/orderErrors.ts');
  const values = {
    ...initialOrderValues,
    pickup_location: '  Kochi Airport  ', drop_location: '  Infopark Kochi  ',
    requested_date: '2099-04-03', requested_time: '10:30',
  };
  const expectedBody = { pickup_location: 'Kochi Airport', drop_location: 'Infopark Kochi', scheduled_at: '2099-04-03T05:00:00.000Z' };
  const order = {
    id: 201, company_id: 7, ...expectedBody,
    requested_date: values.requested_date, requested_time: values.requested_time,
    passenger_count: 1, status: 'received',
  };
  const list = { orders: [order], total: 1, page: 1, limit: 20, totalPages: 1 };
  const requests = [];
  let response = { success: true, data: order };
  let failure;
  setAccessToken('orders-unit-token');
  api.defaults.adapter = async config => {
    requests.push(config);
    assert.match(config.url, /^\/company\/orders(\/\d+)?$/);
    assert.equal(config.headers.Authorization, 'Bearer orders-unit-token');
    if (failure) throw failure;
    return { config, status: 200, statusText: 'OK', headers: {}, data: response };
  };

  assert.equal(localPickupDate('2099-04-03', '10:30').toISOString(), expectedBody.scheduled_at);
  assert.equal(localPickupDate('2100-02-29', '10:30'), null, 'A non-leap-year date must not roll into March');
  assert.notEqual(localPickupDate('2096-02-29', '10:30'), null);
  for (const [date, time] of [
    ['2099-02-30', '10:30'], ['2099-04-31', '10:30'], ['2099-13-01', '10:30'],
    ['2099-00-01', '10:30'], ['2099-01-00', '10:30'], ['2099-4-03', '10:30'],
    ['invalid', '10:30'], ['2099-04-03', '24:00'], ['2099-04-03', '10:60'],
    ['2099-04-03', '10:30:01'], ['2099-04-03', ''],
  ]) {
    assert.equal(localPickupDate(date, time), null, `${date} ${time} must be rejected`);
    assert.equal(orderSchema.safeParse({ ...values, requested_date: date, requested_time: time }).success, false);
  }
  for (const invalid of [
    { pickup_location: '' }, { pickup_location: '  ' }, { drop_location: '  ' },
    { requested_date: '' }, { requested_time: '' }, { requested_date: '2020-01-01' },
    { passenger_count: '0' }, { passenger_count: '-1' }, { passenger_count: '1.5' },
    { passenger_count: 'NaN' }, { passenger_count: '1e3' }, { passenger_count: '2147483648' },
    { vehicle_type: 'helicopter' },
  ]) assert.equal(orderSchema.safeParse({ ...values, ...invalid }).success, false, JSON.stringify(invalid));
  for (const [field, limit] of [
    ['pickup_location', 500], ['drop_location', 500], ['contact_person', 255],
    ['contact_phone', 20], ['receiver_phone', 20], ['notes', 1000],
  ]) {
    assert.equal(orderSchema.safeParse({ ...values, [field]: 'x'.repeat(limit) }).success, true, `${field} accepts its backend maximum`);
    assert.equal(orderSchema.safeParse({ ...values, [field]: 'x'.repeat(limit + 1) }).success, false, `${field} rejects values beyond its backend maximum`);
  }
  assert.deepEqual(toOrderRequest({ ...values, passenger_count: '  ', notes: '  ', contact_phone: '  ' }), expectedBody);
  const optionalValues = {
    ...values, vehicle_type: 'truck', passenger_count: ' 3 ', contact_person: '  Priya Sharma  ',
    contact_phone: ' 9876543210 ', receiver_phone: ' 9876543211 ', notes: ' Call before arrival. ',
  };
  const optionalBody = {
    ...expectedBody, vehicle_type: 'truck', passenger_count: 3, contact_person: 'Priya Sharma',
    contact_phone: '9876543210', receiver_phone: '9876543211', notes: 'Call before arrival.',
  };
  assert.deepEqual(toOrderRequest(optionalValues), optionalBody);
  assert.deepEqual(toOrderRequest({ ...values, company_id: 999, id: 999, status: 'accepted', estimated_amount: 0 }), expectedBody, 'Only company-create fields can enter the request');
  await assert.rejects(() => companyOrdersService.create({ ...values, pickup_location: ' ' }));
  assert.equal(requests.length, 0, 'Invalid order data must never reach the API');

  assert.deepEqual(await companyOrdersService.create(optionalValues), order);
  assert.equal(requests.at(-1).method, 'post');
  assert.deepEqual(JSON.parse(requests.at(-1).data), optionalBody);
  assert.equal(requests.at(-1).params, undefined);
  response = { success: true, data: list };
  const controller = new AbortController();
  assert.deepEqual(await companyOrdersService.list(2, controller.signal), list);
  assert.equal(requests.at(-1).method, 'get');
  assert.deepEqual(requests.at(-1).params, { page: 2, limit: 20 });
  assert.equal(requests.at(-1).signal, controller.signal);

  response = { success: true, data: order };
  assert.deepEqual(await companyOrdersService.getById(201, controller.signal), order);
  assert.equal(requests.at(-1).method, 'get');
  assert.equal(requests.at(-1).url, '/company/orders/201');
  assert.equal(requests.at(-1).signal, controller.signal);

  for (const malformed of [
    null, { success: false, data: order }, { success: true, data: null },
    { success: true, data: { ...order, id: 0 } },
    { success: true, data: { ...order, company_id: '7' } },
    { success: true, data: { ...order, status: 'unknown' } },
  ]) {
    response = malformed;
    await assert.rejects(() => companyOrdersService.create(values), /could not confirm.*Check My Orders/);
  }
  for (const malformed of [
    null, { success: false, data: list }, { success: true, data: [] },
    { success: true, data: { ...list, orders: [{ ...order, passenger_count: '3' }] } },
    { success: true, data: { ...list, total: -1 } },
    { success: true, data: { ...list, page: 0 } },
  ]) {
    response = malformed;
    await assert.rejects(() => companyOrdersService.list(), /order list response was invalid/);
  }
  response = { success: true, data: { orders: [], total: 0, page: 1, limit: 20, totalPages: 0 } };
  assert.deepEqual((await companyOrdersService.list()).orders, []);

  const validation = { isAxiosError: true, response: { status: 400, data: { error: { code: 'VALIDATION_ERROR', message: 'pickup_location must be shorter than or equal to 500 characters; passenger_count must not be less than 1' } } } };
  const validationError = orderSubmissionError(validation);
  assert.match(validationError.fields.pickup_location, /500/);
  assert.match(validationError.fields.passenger_count, /less than 1/);
  const scheduleError = orderSubmissionError({ isAxiosError: true, response: { status: 422, data: { error: { message: ['scheduled_at must be a valid ISO 8601 datetime'] } } } });
  assert.match(scheduleError.fields.requested_time, /scheduled_at/);
  const network = { isAxiosError: true, message: 'Network Error' };
  assert.match(orderSubmissionError(network).message, /Check your connection and My Orders/);
  const denied = { isAxiosError: true, response: { status: 403, data: { error: { message: 'Company is not verified' } } } };
  assert.equal(orderSubmissionError(denied).message, 'Company is not verified');
  assert.deepEqual(orderSubmissionError(denied).fields, {});
  failure = denied;
  await assert.rejects(() => companyOrdersService.create(values), error => error === denied);
  failure = network;
  await assert.rejects(() => companyOrdersService.list(), error => error === network);

  console.log('PASS: order date/calendar validation, field limits, local-time conversion, numeric optionals, authenticated API contracts, strict response validation and error mapping.');
} finally {
  await server.close();
  if (originalTimeZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimeZone;
}
