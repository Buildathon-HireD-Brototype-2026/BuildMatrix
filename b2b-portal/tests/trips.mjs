import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { companyTripsService } = await server.ssrLoadModule('/src/features/trips/services/companyTrips.service.ts');

  setAccessToken('company-trips-unit-test-token');

  const mockActiveTrip = {
    id: 101,
    trip_number: 'TRP-2026-101',
    order_id: 501,
    order_number: 'ORD-2026-501',
    company_id: 1,
    company_name: 'Apex Logistics',
    driver_id: 42,
    driver_name: 'Rajesh Kumar',
    driver_phone: '+91 98765 43210',
    driver_license_number: 'DL-0420110012345',
    status: 'ongoing',
    pickup_location: 'Indiranagar 100ft Rd, Bangalore',
    drop_location: 'Whitefield ITPL Gate 2, Bangalore',
    scheduled_at: '2026-10-28T09:00:00.000Z',
    requested_date: '2026-10-28',
    requested_time: '09:00',
    vehicle_type: 'sedan',
    passenger_count: 2,
    estimated_duration_minutes: 45,
    estimated_distance_km: 18.5,
    eta: '2026-10-28T09:45:00.000Z',
    start_time: '2026-10-28T09:02:15.000Z',
    end_time: null,
    start_selfie_url: 'https://r2.storage.example.com/selfies/start-101.jpg',
    closure_selfie_url: null,
    closing_otp: null,
    trip_amount: 1200,
    created_at: '2026-10-28T08:30:00.000Z',
    updated_at: '2026-10-28T09:02:15.000Z',
  };

  const mockCompletedTripReport = {
    trip_id: 101,
    trip_number: 'TRP-2026-101',
    order_id: 501,
    order_number: 'ORD-2026-501',
    company_id: 1,
    company_name: 'Apex Logistics',
    status: 'closed',
    is_closed: true,
    completed_at: '2026-10-28T09:44:30.000Z',
    driver: {
      id: 42,
      name: 'Rajesh Kumar',
      phone: '+91 98765 43210',
      license_number: 'DL-0420110012345',
    },
    route: {
      pickup_location: 'Indiranagar 100ft Rd, Bangalore',
      drop_location: 'Whitefield ITPL Gate 2, Bangalore',
      estimated_distance_km: 18.5,
    },
    timings: {
      scheduled_at: '2026-10-28T09:00:00.000Z',
      start_time: '2026-10-28T09:02:15.000Z',
      end_time: '2026-10-28T09:44:30.000Z',
      actual_duration_minutes: 42,
    },
    financials: {
      agreed_fare: 1200,
      total_expenses: 150,
      expenses: [
        {
          id: 1,
          expense_type: 'toll',
          amount: 150,
          description: 'Airport Expressway Toll',
          receipt_url: 'https://r2.storage.example.com/receipts/toll-1.jpg',
        },
      ],
    },
    verification: {
      start_selfie_url: 'https://r2.storage.example.com/selfies/start-101.jpg',
      closure_selfie_url: 'https://r2.storage.example.com/selfies/closure-101.jpg',
      delivery_confirmed: true,
    },
    notes: 'Safe delivery confirmed via OTP 482910',
  };

  api.defaults.adapter = async (config) => {
    assert.equal(config.headers.Authorization, 'Bearer company-trips-unit-test-token');

    // 1. GET /company/trips
    if (config.url === '/company/trips' && config.method === 'get') {
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { success: true, data: [mockActiveTrip] },
      };
    }

    // 2. GET /company/trips/:id
    if (config.url === '/company/trips/101' && config.method === 'get') {
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { success: true, data: mockActiveTrip },
      };
    }

    // 3. GET /company/trips/:id/report
    if (config.url === '/company/trips/101/report' && config.method === 'get') {
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { success: true, data: mockCompletedTripReport },
      };
    }

    // 4. GET 404 for non-existent trip
    if (config.url === '/company/trips/999') {
      const err = new Error('Request failed with status code 404');
      err.response = { status: 404, data: { message: 'Trip not found' } };
      throw err;
    }

    return { config, status: 404, statusText: 'Not Found', headers: {}, data: { success: false } };
  };

  // --- Suite 1: List Trips ---
  const trips = await companyTripsService.list();
  assert.equal(Array.isArray(trips), true, 'Trips must be returned as an array');
  assert.equal(trips.length, 1);
  assert.equal(trips[0].trip_number, 'TRP-2026-101');
  assert.equal(trips[0].status, 'ongoing');
  assert.equal(trips[0].driver_name, 'Rajesh Kumar');

  // --- Suite 2: Single Trip Details ---
  const trip = await companyTripsService.getById(101);
  assert.equal(trip.id, 101);
  assert.equal(trip.order_id, 501);
  assert.equal(trip.pickup_location, 'Indiranagar 100ft Rd, Bangalore');
  assert.equal(trip.drop_location, 'Whitefield ITPL Gate 2, Bangalore');
  assert.equal(trip.driver_phone, '+91 98765 43210');
  assert.equal(trip.vehicle_type, 'sedan');
  assert.equal(trip.estimated_duration_minutes, 45);
  assert.equal(trip.trip_amount, 1200);

  // --- Suite 3: Closed Trip Report Verification (PRD B-03, B-05) ---
  const report = await companyTripsService.getReport(101);
  assert.equal(report.is_closed, true, 'Report is_closed must be true for completed trips');
  assert.equal(report.trip_number, 'TRP-2026-101');
  assert.equal(report.company_id, 1);
  assert.equal(report.verification?.delivery_confirmed, true);
  assert.equal(report.financials?.agreed_fare, 1200);
  assert.equal(report.financials?.total_expenses, 150);
  assert.equal(report.financials?.expenses?.length, 1);
  assert.equal(report.financials?.expenses[0].expense_type, 'toll');
  assert.equal(report.timings?.actual_duration_minutes, 42);
  assert.equal(report.driver?.name, 'Rajesh Kumar');
  assert.equal(report.verification?.closure_selfie_url, 'https://r2.storage.example.com/selfies/closure-101.jpg');

  // --- Suite 4: Error Handling ---
  await assert.rejects(
    async () => {
      await companyTripsService.getById(999);
    },
    /404/,
    'Non-existent trip ID must reject with 404 error'
  );

  console.log('PASS: B2B Company Trips lifecycle, active tracking, and Trip Report dossier verified.');
} finally {
  await server.close();
}
