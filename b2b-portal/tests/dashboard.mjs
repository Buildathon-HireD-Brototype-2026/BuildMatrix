import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { companyDashboardApi } = await server.ssrLoadModule('/src/features/dashboard/services/companyDashboardApi.ts');

  setAccessToken('dashboard-unit-token');

  const now = new Date();
  const mockOrders = [
    { id: 101, order_number: 'ORD-2026-1011', company_id: 1, pickup_location: 'Kochi Terminal', drop_location: 'Calicut Hub', requested_date: '2026-10-26', requested_time: '10:00', status: 'received' },
    { id: 102, order_number: 'ORD-2026-1012', company_id: 1, pickup_location: 'Aluva Hub', drop_location: 'Palakkad Corridor', requested_date: '2026-10-26', requested_time: '11:00', status: 'accepted' },
    { id: 103, order_number: 'ORD-2026-1013', company_id: 1, pickup_location: 'Kottayam Center', drop_location: 'Ernakulam Depot', requested_date: '2026-10-25', requested_time: '14:00', status: 'completed' },
  ];

  const mockTrips = [
    {
      id: 501,
      trip_number: 'TRP-2026-1011',
      order_id: 102,
      order_number: 'ORD-2026-1012',
      pickup_location: 'Aluva Hub',
      drop_location: 'Palakkad Corridor',
      status: 'ongoing',
      driver_name: 'Suresh Kumar',
      vehicle_type: '14ft Truck',
      closing_otp: '849201', // 🔑 PRD D-09 Delivery Closing OTP
      eta: new Date(Date.now() + 3600000).toISOString(),
    },
    {
      id: 502,
      trip_number: 'TRP-2026-1013',
      order_id: 103,
      order_number: 'ORD-2026-1013',
      pickup_location: 'Kottayam Center',
      drop_location: 'Ernakulam Depot',
      status: 'completed',
      driver_name: 'Rahul Sharma',
      trip_amount: 3200,
      end_time: now.toISOString(),
    },
  ];

  const mockStatements = [
    {
      id: 901,
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      total_trips: 12,
      total_amount: 45000,
      total_expenses: 1200,
      net_amount: 46200,
      status: 'verified',
    },
  ];

  const capturedUrls = [];
  api.defaults.adapter = async (config) => {
    capturedUrls.push(config.url);
    assert.equal(config.headers.Authorization, 'Bearer dashboard-unit-token');

    if (config.url === '/company/orders') {
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: { orders: mockOrders, total: 3 } } };
    }
    if (config.url === '/company/trips') {
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: mockTrips } };
    }
    if (config.url === '/company/statements') {
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: mockStatements } };
    }

    return { config, status: 404, statusText: 'Not Found', headers: {}, data: { success: false } };
  };

  const data = await companyDashboardApi.getDashboardData();

  // 1. Verify live shipment & dispatch telemetry
  assert.equal(data.activeTripsCount, 1, 'Should count 1 ongoing trip');
  assert.equal(data.pendingOrdersCount, 1, 'Should count 1 received/pending order');
  assert.equal(data.completedThisMonth, 1, 'Should count 1 completed trip in the current month');

  // 2. Verify Delivery Closing OTP widget data (PRD D-09)
  assert.equal(data.ongoingTrips.length, 1);
  const liveTrip = data.ongoingTrips[0];
  assert.equal(liveTrip.id, 501);
  assert.equal(liveTrip.trip_number, 'TRP-2026-1011');
  assert.equal(liveTrip.driver_name, 'Suresh Kumar');
  assert.equal(liveTrip.closing_otp, '849201', 'Delivery closing code must be exposed to the client per PRD D-09');

  // 3. Verify Recent Orders (up to 5)
  assert.equal(data.recentOrders.length, 3);
  assert.equal(data.recentOrders[0].order_number, 'ORD-2026-1011');
  assert.equal(data.recentOrders[0].status, 'received');

  // 4. Verify Billing & Statements
  assert.ok(data.latestStatement, 'Latest verified statement must be present');
  assert.equal(data.latestStatement.net_amount, 46200);
  assert.equal(data.latestStatement.status, 'verified');

  console.log('PASS: B2B Dashboard telemetry, active delivery tracking, PRD D-09 closing OTP, and verified statements widget.');
} finally {
  await server.close();
}
