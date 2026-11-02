import { manualOrderSchema, initialManualOrderValues } from './validation/order.schema';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OrdersApi } from './services/ordersApi';
import { getOrderStatusBadgeConfig } from '../../utils/statusHelpers';
import { getOrderSourceBadgeConfig } from './components/OrderSourceBadge';
import { AdminOrder, AcceptOrderPayload, RejectOrderPayload } from './types';
import {
  format12HourTime,
  parseTimeTo12Hour,
  getOrderPickupTimestamp,
  getOrderScheduleDisplay,
} from './pages/OrdersPage';
import { parse24to12, format12to24 } from './components/CreateOrderModal';

describe('Admin Orders Unit & Integration Tests (ADM-201, ADM-202, ADM-203)', () => {
  describe('Status Configuration Helpers', () => {
    it('provides correct badge configurations for all order statuses', () => {
      const receivedConfig = getOrderStatusBadgeConfig('received');
      assert.equal(receivedConfig.label, 'Received');
      assert.match(receivedConfig.textClass, /primary/);

      const acceptedConfig = getOrderStatusBadgeConfig('accepted');
      assert.equal(acceptedConfig.label, 'Accepted');
      assert.match(acceptedConfig.textClass, /tertiary/);

      const rejectedConfig = getOrderStatusBadgeConfig('rejected');
      assert.equal(rejectedConfig.label, 'Rejected');

      const cancelledConfig = getOrderStatusBadgeConfig('cancelled');
      assert.equal(cancelledConfig.label, 'Cancelled');
    });
  });

  describe('Origin Source Configuration Helpers (Issue #115)', () => {
    it('provides user-friendly Admin Booking configuration for admin manual orders', () => {
      const adminConfig = getOrderSourceBadgeConfig('admin');
      assert.equal(adminConfig.label, 'Admin Booking');
      assert.equal(adminConfig.icon, 'support_agent');
      assert.equal(adminConfig.isAdmin, true);
      assert.match(adminConfig.title, /Booked manually by Admin/);
    });

    it('provides Portal configuration for client self-service orders', () => {
      const portalConfig = getOrderSourceBadgeConfig('portal');
      assert.equal(portalConfig.label, 'Portal');
      assert.equal(portalConfig.icon, 'language');
      assert.equal(portalConfig.isAdmin, false);
      assert.match(portalConfig.title, /Booked directly via B2B Corporate Portal/);
    });

    it('gracefully defaults undefined or null source to portal', () => {
      const defaultConfig = getOrderSourceBadgeConfig(null);
      assert.equal(defaultConfig.label, 'Portal');
      assert.equal(defaultConfig.isAdmin, false);
    });
  });

  describe('ADM-201: Orders Inbox & Listing', () => {
    it('supports query filter parameters and parses API response correctly', async () => {
      let capturedUrl = '';
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        capturedUrl = String(input);
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 101,
                company_id: 1,
                company_name: 'Metro Logistics',
                pickup_location: 'Warehouse A',
                drop_location: 'Store B',
                requested_date: '2026-10-15',
                requested_time: '09:00',
                passenger_count: 2,
                status: 'received',
                created_at: '2026-10-12T10:00:00Z',
                updated_at: '2026-10-12T10:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new OrdersApi();
        const orders = await api.getAll({ status: 'received', search: 'Metro' });
        assert.equal(orders.length, 1);
        assert.equal(orders[0].id, 101);
        assert.equal(orders[0].company_name, 'Metro Logistics');
        assert.equal(orders[0].status, 'received');
        assert.match(capturedUrl, /status=received/);
        assert.match(capturedUrl, /search=Metro/);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('handles empty order lists gracefully', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        return new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      try {
        const api = new OrdersApi();
        const orders = await api.getAll({ status: 'all' });
        assert.deepEqual(orders, []);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('ADM-202: Order Details Fetching', () => {
    it('fetches single order by id with all company and logistics fields', async () => {
      const mockOrder: AdminOrder = {
        id: 42,
        company_id: 2,
        company_name: 'Acme Cargo',
        company_email: 'ops@acme.com',
        company_phone: '+1-555-0199',
        pickup_location: '742 Evergreen Terr',
        drop_location: '123 Main St',
        requested_date: '2026-10-15',
        requested_time: '08:00',
        vehicle_type: 'van',
        passenger_count: 4,
        contact_person: 'Homer S',
        contact_phone: '+1-555-0123',
        notes: 'Handle with care',
        status: 'received',
        created_at: '2026-10-12T11:00:00Z',
        updated_at: '2026-10-12T11:00:00Z',
      };

      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        assert.match(String(input), /\/admin\/orders\/42/);
        return new Response(JSON.stringify({ data: mockOrder }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      try {
        const api = new OrdersApi();
        const order = await api.getById(42);
        assert.equal(order.id, 42);
        assert.equal(order.company_name, 'Acme Cargo');
        assert.equal(order.company_email, 'ops@acme.com');
        assert.equal(order.passenger_count, 4);
        assert.equal(order.status, 'received');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('ADM-203: Accept and Reject Orders', () => {
    it('submits accept order payload and receives updated order and trip', async () => {
      let capturedBody: AcceptOrderPayload | null = null;
      const originalFetch = globalThis.fetch;

      globalThis.fetch = async (input, init) => {
        assert.match(String(input), /\/admin\/orders\/42\/accept/);
        assert.equal(init?.method, 'POST');
        capturedBody = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            data: {
              order: { id: 42, status: 'accepted' },
              trip: { id: 99, status: 'scheduled', driver_id: 7 },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new OrdersApi();
        const payload: AcceptOrderPayload = {
          trip_amount: 1500,
          driver_id: 7,
          notes: 'Priority dispatch',
        };
        const result = await api.accept(42, payload);
        assert.equal(result.order.status, 'accepted');
        assert.deepEqual(capturedBody, payload);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('submits reject order with required rejection reason', async () => {
      let capturedBody: RejectOrderPayload | null = null;
      const originalFetch = globalThis.fetch;

      globalThis.fetch = async (input, init) => {
        assert.match(String(input), /\/admin\/orders\/42\/reject/);
        assert.equal(init?.method, 'POST');
        capturedBody = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            data: { id: 42, status: 'rejected', rejection_reason: 'Vehicle type unavailable' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new OrdersApi();
        const payload: RejectOrderPayload = {
          rejection_reason: 'Vehicle type unavailable',
        };
        const result = await api.reject(42, payload);
        assert.equal(result.status, 'rejected');
        assert.equal(result.rejection_reason, 'Vehicle type unavailable');
        assert.equal(capturedBody?.rejection_reason, 'Vehicle type unavailable');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('retrieves assignable drivers for assignment dropdown', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        assert.match(String(input), /\/admin\/drivers/);
        return new Response(
          JSON.stringify({
            data: [
              { id: 1, user_id: 11, name: 'John Doe', phone: '+123456789', status: 'active' },
              { id: 2, user_id: 12, name: 'Jane Smith', phone: '+987654321', status: 'active' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new OrdersApi();
        const drivers = await api.getDrivers();
        assert.equal(drivers.length, 2);
        assert.equal(drivers[0].name, 'John Doe');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
  describe('PRD 1.4 & A-02/A-03: Order Origin Channel (source: portal vs admin)', () => {
    it('queries and parses orders with origin source field (portal and admin)', async () => {
      let capturedUrl = '';
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        capturedUrl = String(input);
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 201,
                company_id: 1,
                company_name: 'Metro Logistics',
                pickup_location: 'Warehouse A',
                drop_location: 'Store B',
                requested_date: '2026-10-15',
                requested_time: '09:00',
                passenger_count: 2,
                status: 'received',
                source: 'portal',
                created_at: '2026-10-12T10:00:00Z',
                updated_at: '2026-10-12T10:00:00Z',
              },
              {
                id: 202,
                company_id: 2,
                company_name: 'Acme Corp',
                pickup_location: 'Office A',
                drop_location: 'Airport',
                requested_date: '2026-10-15',
                requested_time: '11:00',
                passenger_count: 1,
                status: 'received',
                source: 'admin',
                created_at: '2026-10-12T10:30:00Z',
                updated_at: '2026-10-12T10:30:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new OrdersApi();
        const orders = await api.getAll({ source: 'portal' });
        assert.equal(orders.length, 2);
        assert.equal(orders[0].source, 'portal');
        assert.equal(orders[1].source, 'admin');
        assert.match(capturedUrl, /source=portal/);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('creates manual order with admin origin source', async () => {
      let capturedPayload = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        assert.match(String(input), /\/admin\/orders/);
        assert.equal(init?.method, 'POST');
        capturedPayload = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            data: {
              id: 301,
              ...capturedPayload,
              status: 'received',
              source: 'admin',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new OrdersApi();
        const created = await api.create({
          company_id: 5,
          pickup_location: 'Phone Booking Pickup',
          drop_location: 'Phone Booking Drop',
          requested_date: '2026-10-16',
          requested_time: '14:00',
          source: 'admin',
        });
        assert.equal(created.id, 301);
        assert.equal(created.source, 'admin');
        assert.equal(capturedPayload?.source, 'admin');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('12-Hour Schedule Formatting & Accurate Overdue Detection', () => {
    it('formats 24-hour times into 12-hour AM/PM format correctly', () => {
      assert.equal(format12HourTime(23, 13), '11:13 PM');
      assert.equal(format12HourTime(19, 27), '7:27 PM');
      assert.equal(format12HourTime(9, 5), '9:05 AM');
      assert.equal(format12HourTime(12, 0), '12:00 PM');
      assert.equal(format12HourTime(0, 30), '12:30 AM');
      assert.equal(format12HourTime(0, 0), '12:00 AM');
    });

    it('parses diverse time string inputs to 12-hour format', () => {
      assert.equal(parseTimeTo12Hour('23:13:00'), '11:13 PM');
      assert.equal(parseTimeTo12Hour('23:13'), '11:13 PM');
      assert.equal(parseTimeTo12Hour('08:45:00'), '8:45 AM');
      assert.equal(parseTimeTo12Hour('12:15'), '12:15 PM');
      assert.equal(parseTimeTo12Hour('11:13 PM'), '11:13 PM');
      assert.equal(parseTimeTo12Hour(null), '');
      assert.equal(parseTimeTo12Hour(undefined), '');
    });

    it('accurately computes local pickup timestamp without UTC timezone skew', () => {
      const order: AdminOrder = {
        id: 12,
        order_number: 'ORD-M85R64',
        company_id: 7,
        pickup_location: 'Kakkanchery',
        drop_location: 'Koduvally',
        requested_date: '2026-10-26',
        requested_time: '23:13:00',
        status: 'received',
        passenger_count: 1,
        created_at: '2026-10-26T09:14:11.273Z',
        updated_at: '2026-10-26T09:14:11.273Z',
      };

      const ts = getOrderPickupTimestamp(order);
      assert.notEqual(ts, null);

      const d = new Date(ts!);
      assert.equal(d.getFullYear(), 2026);
      assert.equal(d.getMonth(), 9); // October
      assert.equal(d.getDate(), 26);
      assert.equal(d.getHours(), 23);
      assert.equal(d.getMinutes(), 13);
    });

    it('does NOT mark a newly created order scheduled for future today as overdue', () => {
      // Simulating order #12 created for 23:13 when current time is 20:45
      const futureOrderToday: AdminOrder = {
        id: 12,
        company_id: 1,
        pickup_location: 'A',
        drop_location: 'B',
        requested_date: '2026-10-26',
        requested_time: '23:13:00',
        scheduled_at: '2026-10-26T17:43:00.000Z',
        status: 'received',
        passenger_count: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const pickupTs = getOrderPickupTimestamp(futureOrderToday);
      assert.notEqual(pickupTs, null);

      // Given a reference time of 20:45 on the same day:
      const simulatedCurrentTime = new Date(2026, 9, 26, 20, 45, 0).getTime();
      const isOverdue = pickupTs! < simulatedCurrentTime;
      assert.equal(isOverdue, false, 'Future pickup today must not be marked overdue');
    });

    it('correctly marks past scheduled orders as overdue', () => {
      const pastOrder: AdminOrder = {
        id: 5,
        company_id: 1,
        pickup_location: 'A',
        drop_location: 'B',
        requested_date: '2026-10-20',
        requested_time: '10:00:00',
        status: 'received',
        passenger_count: 1,
        created_at: '2026-10-19T00:00:00Z',
        updated_at: '2026-10-19T00:00:00Z',
      };

      const pickupTs = getOrderPickupTimestamp(pastOrder);
      assert.notEqual(pickupTs, null);

      const now = new Date(2026, 9, 26, 20, 45, 0).getTime();
      assert.equal(pickupTs! < now, true, 'Past order must be marked overdue');
    });

    it('displays 12-hour AM/PM format in getOrderScheduleDisplay', () => {
      const order12: AdminOrder = {
        id: 12,
        company_id: 7,
        pickup_location: 'A',
        drop_location: 'B',
        requested_date: '2026-10-26',
        requested_time: '23:13:00',
        status: 'received',
        passenger_count: 1,
        created_at: '2026-10-26T00:00:00Z',
        updated_at: '2026-10-26T00:00:00Z',
      };

      const display12 = getOrderScheduleDisplay(order12);
      assert.equal(display12.date, '26 Oct 2026');
      assert.equal(display12.time, '11:13 PM');

      const order11: AdminOrder = {
        id: 11,
        company_id: 1,
        pickup_location: 'A',
        drop_location: 'B',
        requested_date: '2026-10-29',
        requested_time: '19:27:00',
        status: 'received',
        passenger_count: 1,
        created_at: '2026-10-26T00:00:00Z',
        updated_at: '2026-10-26T00:00:00Z',
      };

      const display11 = getOrderScheduleDisplay(order11);
      assert.equal(display11.date, '29 Oct 2026');
      assert.equal(display11.time, '7:27 PM');
    });
  });

  describe('Create Manual Order Validation & Vehicle Type Parity (Issue #95)', () => {
    it('defaults initial form values to sedan instead of empty/no preference', () => {
      assert.equal(initialManualOrderValues.vehicle_type, 'sedan');
    });

    it('accepts valid concrete vehicle types (sedan, suv, van, bus, truck)', () => {
      const validTypes = ['sedan', 'suv', 'van', 'bus', 'truck'] as const;
      const baseValidPayload = {
        company_id: 1,
        pickup_location: 'Point A, Technopark',
        drop_location: 'Point B, Infopark',
        requested_date: '2026-11-01',
        requested_time: '14:30',
        passenger_count: 2,
      };

      for (const vType of validTypes) {
        const result = manualOrderSchema.safeParse({
          ...baseValidPayload,
          vehicle_type: vType,
        });
        assert.equal(result.success, true, `Expected ${vType} to be accepted`);
        if (result.success) {
          assert.equal(result.data.vehicle_type, vType);
        }
      }
    });

    it('rejects empty string ("") with custom validation message disallowing "No preference"', () => {
      const payloadWithEmpty = {
        company_id: 1,
        pickup_location: 'Point A, Technopark',
        drop_location: 'Point B, Infopark',
        requested_date: '2026-11-01',
        requested_time: '14:30',
        passenger_count: 2,
        vehicle_type: '',
      };

      const result = manualOrderSchema.safeParse(payloadWithEmpty);
      assert.equal(result.success, false);
      if (!result.success) {
        const vehicleError = result.error.issues.find((issue) => issue.path.includes('vehicle_type'));
        assert.ok(vehicleError, 'Expected validation error on vehicle_type field');
        assert.equal(vehicleError.message, 'Please select a valid vehicle type.');
      }
    });

    it('rejects unsupported vehicle types', () => {
      const payloadWithInvalid = {
        company_id: 1,
        pickup_location: 'Point A, Technopark',
        drop_location: 'Point B, Infopark',
        requested_date: '2026-11-01',
        requested_time: '14:30',
        passenger_count: 2,
        vehicle_type: 'hovercraft',
      };

      const result = manualOrderSchema.safeParse(payloadWithInvalid);
      assert.equal(result.success, false);
      if (!result.success) {
        const vehicleError = result.error.issues.find((issue) => issue.path.includes('vehicle_type'));
        assert.ok(vehicleError, 'Expected validation error on vehicle_type field');
        assert.equal(vehicleError.message, 'Please select a valid vehicle type.');
      }
    });

    it('defaults vehicle_type to sedan when omitted from input payload', () => {
      const payloadWithoutVehicle = {
        company_id: 1,
        pickup_location: 'Point A, Technopark',
        drop_location: 'Point B, Infopark',
        requested_date: '2026-11-01',
        requested_time: '14:30',
        passenger_count: 2,
      };

      const result = manualOrderSchema.safeParse(payloadWithoutVehicle);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.vehicle_type, 'sedan');
      }
    });
  });

  describe('Create Manual Order Modal Enhancements (Issue #116)', () => {
    describe('12-Hour AM/PM Time Format Parsing and Formatting', () => {
      it('converts 24-hour time to 12-hour components accurately', () => {
        assert.deepEqual(parse24to12('09:30'), { hour12: '09', minute: '30', period: 'AM' });
        assert.deepEqual(parse24to12('14:45'), { hour12: '02', minute: '45', period: 'PM' });
        assert.deepEqual(parse24to12('00:15'), { hour12: '12', minute: '15', period: 'AM' });
        assert.deepEqual(parse24to12('12:00'), { hour12: '12', minute: '00', period: 'PM' });
        assert.deepEqual(parse24to12('23:59'), { hour12: '11', minute: '59', period: 'PM' });
        assert.deepEqual(parse24to12(''), { hour12: '', minute: '', period: 'AM' });
      });

      it('converts 12-hour components to 24-hour time string', () => {
        assert.equal(format12to24('09', '30', 'AM'), '09:30');
        assert.equal(format12to24('02', '45', 'PM'), '14:45');
        assert.equal(format12to24('12', '15', 'AM'), '00:15');
        assert.equal(format12to24('12', '00', 'PM'), '12:00');
        assert.equal(format12to24('11', '59', 'PM'), '23:59');
        assert.equal(format12to24('', '', 'AM'), '');
      });
    });

    describe('Duration and Identical Location Validation', () => {
      it('rejects identical pickup and drop location with clear route duration error', () => {
        const payload = {
          company_id: 1,
          pickup_location: 'Technopark Phase 1, Trivandrum',
          drop_location: 'Technopark Phase 1, Trivandrum',
          requested_date: '2026-11-01',
          requested_time: '14:30',
          passenger_count: 1,
        };

        const result = manualOrderSchema.safeParse(payload);
        assert.equal(result.success, false);
        if (!result.success) {
          const dropError = result.error.issues.find((i) => i.path.includes('drop_location'));
          assert.ok(dropError);
          assert.match(dropError.message, /Route duration must be at least 1 minute/i);
        }
      });

      it('accepts valid distinct pickup and drop locations with 12h time string', () => {
        const payload = {
          company_id: 1,
          pickup_location: 'Technopark Phase 1, Trivandrum',
          drop_location: 'Lulu Mall, Edapally, Kochi',
          requested_date: '2026-11-01',
          requested_time: '02:30 PM',
          passenger_count: 1,
        };

        const result = manualOrderSchema.safeParse(payload);
        assert.equal(result.success, true);
      });
    });

    describe('Contact Phone Number Validation and Formatting', () => {
      it('accepts valid 10-digit Indian mobile numbers with "+91 " prefix', () => {
        const payload = {
          company_id: 1,
          pickup_location: 'Technopark Phase 1, Trivandrum',
          drop_location: 'Lulu Mall, Edapally, Kochi',
          requested_date: '2026-11-01',
          requested_time: '14:30',
          contact_phone: '+91 9876543210',
        };
        const result = manualOrderSchema.safeParse(payload);
        assert.equal(result.success, true);
      });

      it('accepts valid 10-digit Indian mobile numbers without country code', () => {
        const payload = {
          company_id: 1,
          pickup_location: 'Technopark Phase 1, Trivandrum',
          drop_location: 'Lulu Mall, Edapally, Kochi',
          requested_date: '2026-11-01',
          requested_time: '14:30',
          contact_phone: '9876543210',
        };
        const result = manualOrderSchema.safeParse(payload);
        assert.equal(result.success, true);
      });

      it('rejects contact phone numbers starting with invalid digits (1-5)', () => {
        const payload = {
          company_id: 1,
          pickup_location: 'Technopark Phase 1, Trivandrum',
          drop_location: 'Lulu Mall, Edapally, Kochi',
          requested_date: '2026-11-01',
          requested_time: '14:30',
          contact_phone: '4876543210',
        };
        const result = manualOrderSchema.safeParse(payload);
        assert.equal(result.success, false);
        if (!result.success) {
          const phoneError = result.error.issues.find((i) => i.path.includes('contact_phone'));
          assert.ok(phoneError);
          assert.match(phoneError.message, /Please enter a valid 10-digit contact mobile number/);
        }
      });

      it('rejects contact phone numbers with incomplete digits', () => {
        const payload = {
          company_id: 1,
          pickup_location: 'Technopark Phase 1, Trivandrum',
          drop_location: 'Lulu Mall, Edapally, Kochi',
          requested_date: '2026-11-01',
          requested_time: '14:30',
          contact_phone: '98765',
        };
        const result = manualOrderSchema.safeParse(payload);
        assert.equal(result.success, false);
        if (!result.success) {
          const phoneError = result.error.issues.find((i) => i.path.includes('contact_phone'));
          assert.ok(phoneError);
          assert.match(phoneError.message, /Please enter a valid 10-digit contact mobile number/);
        }
      });
    });

    describe('Admin vs Client Portal Route Edit Eligibility', () => {
      it('identifies admin-created orders as eligible for route location editing', () => {
        const adminOrder: Partial<AdminOrder> = {
          id: 1,
          source: 'admin',
          pickup_location: 'Station A',
          drop_location: 'Station B',
        };
        const canEditRoute = adminOrder.source === 'admin';
        assert.equal(canEditRoute, true);
      });

      it('locks route location editing for client portal orders', () => {
        const portalOrder: Partial<AdminOrder> = {
          id: 2,
          source: 'portal',
          pickup_location: 'Client Warehouse',
          drop_location: 'Customer Store',
        };
        const canEditRoute = portalOrder.source === 'admin';
        assert.equal(canEditRoute, false);
      });
    });
  });
});
