import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OrdersApi } from './services/ordersApi';
import { getOrderStatusBadgeConfig } from '../../utils/statusHelpers';
import { AdminOrder, AcceptOrderPayload, RejectOrderPayload } from './types';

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
});
