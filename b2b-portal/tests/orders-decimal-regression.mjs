import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Test that companyOrdersService.create correctly parses PostgreSQL decimal strings
// (such as "26.10" and "1500.00") without throwing validation errors.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { companyOrdersService, UncertainOrderCreationError } = await server.ssrLoadModule(
    '/src/features/orders/services/companyOrders.service.ts'
  );

  const values = {
    pickup_location: 'Kochi Airport Terminal 2',
    drop_location: 'Infopark Phase 1, Kakkanad',
    requested_date: '2099-04-03',
    requested_time: '10:30',
    vehicle_type: 'sedan',
    notes: 'Fragile items',
  };

  setAccessToken('regression-test-token');

  let responseData;
  let postCount = 0;

  api.defaults.adapter = async config => {
    if (config.method === 'post' && config.url === '/company/orders') {
      postCount++;
      return { config, status: 201, statusText: 'Created', headers: {}, data: responseData };
    }
    throw new Error(`Unexpected request: ${config.method} ${config.url}`);
  };

  // Test 1: PostgreSQL returns DECIMAL columns as strings ("26.10", "1500.00")
  responseData = {
    success: true,
    data: {
      id: 4,
      company_id: 1,
      pickup_location: values.pickup_location,
      drop_location: values.drop_location,
      requested_date: values.requested_date,
      requested_time: values.requested_time,
      status: 'received',
      vehicle_type: 'sedan',
      estimated_amount: '1500.00',
      estimated_distance_km: '26.10',
      estimated_duration_minutes: '57',
    },
  };

  const createdOrder = await companyOrdersService.create(values);
  assert.equal(createdOrder.id, 4);
  assert.equal(createdOrder.company_id, 1);
  assert.equal(createdOrder.estimated_amount, 1500.0);
  assert.equal(createdOrder.estimated_distance_km, 26.1);
  assert.equal(createdOrder.estimated_duration_minutes, 57);
  assert.equal(postCount, 1, 'Only one order creation request must be made');

  // Test 2: Resilient recovery on successful HTTP 201 even if an unexpected field is present
  responseData = {
    success: true,
    data: {
      id: 5,
      company_id: 1,
      pickup_location: values.pickup_location,
      drop_location: values.drop_location,
      requested_date: values.requested_date,
      requested_time: values.requested_time,
      status: 'received',
      estimated_distance_km: '89.90',
      unexpected_future_field: 'unrecognized_value',
    },
  };

  const recoveredOrder = await companyOrdersService.create(values);
  assert.equal(recoveredOrder.id, 5);
  assert.equal(recoveredOrder.estimated_distance_km, 89.9);
  assert.equal(postCount, 2, 'Total POST count is 2 (one per test)');

  // Test 3: Response with no valid ID throws UncertainOrderCreationError
  responseData = {
    success: true,
    data: { missing_id: true },
  };

  await assert.rejects(
    () => companyOrdersService.create(values),
    err => err instanceof UncertainOrderCreationError,
    'Must throw UncertainOrderCreationError when order ID cannot be extracted'
  );

  // Test 4: Missing or invalid company_id in fallback also throws UncertainOrderCreationError (no defaulting to 0)
  responseData = {
    success: true,
    data: { id: 6, company_id: null },
  };

  await assert.rejects(
    () => companyOrdersService.create(values),
    err => err instanceof UncertainOrderCreationError,
    'Must throw UncertainOrderCreationError when company_id is missing or invalid'
  );

  console.log('✅ ALL REGRESSION TESTS PASSED: PostgreSQL decimal strings handled safely without errors or duplicates.');
} finally {
  await server.close();
}
