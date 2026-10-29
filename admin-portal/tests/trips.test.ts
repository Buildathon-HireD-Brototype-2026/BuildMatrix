import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TripsApi } from '../src/features/trips/services/tripsApi';
import { getTripStatusBadgeConfig } from '../src/utils/statusHelpers';
import { apiClient } from '../src/services/apiClient';
import type { AdminTrip } from '../src/features/trips/types';

describe('Admin Trips & Live Dispatch Unit Tests (ADM-204, PRD Section 5.3, A-06, B-04)', () => {
  describe('Trip Status Formatting & Badge Configuration', () => {
    it('returns correct visual styling and label for each trip status', () => {
      const ongoing = getTripStatusBadgeConfig('ongoing');
      assert.equal(ongoing.label, 'In Transit');
      assert.match(ongoing.textClass, /emerald/);

      const assigned = getTripStatusBadgeConfig('assigned');
      assert.equal(assigned.label, 'Assigned');
      assert.match(assigned.textClass, /primary/);

      const unassigned = getTripStatusBadgeConfig('unassigned');
      assert.equal(unassigned.label, 'Unassigned');
      assert.match(unassigned.textClass, /amber/);

      const closed = getTripStatusBadgeConfig('closed');
      assert.equal(closed.label, 'Closed');

      const cancelled = getTripStatusBadgeConfig('cancelled');
      assert.equal(cancelled.label, 'Cancelled');
      assert.match(cancelled.textClass, /rose/);

      const delayed = getTripStatusBadgeConfig('DELAYED');
      assert.equal(delayed.label, 'Delayed');
      assert.match(delayed.textClass, /error/);
    });
  });

  describe('TripsApi: Trips List & Single Item Retrieval', () => {
    it('fetches all trips across platform and parses list successfully', async () => {
      const mockTrips: AdminTrip[] = [
        {
          id: 101,
          trip_number: 'TRP-101',
          order_id: 201,
          order_number: 'ORD-201',
          driver_id: 12,
          driver_name: 'Vikram Singh',
          company_name: 'Metro Logistics',
          status: 'ongoing',
          pickup_location: 'Indiranagar, Bangalore',
          drop_location: 'Whitefield, Bangalore',
          trip_amount: 1400,
          driver_share_percent: 30,
          driver_share_amount: 420,
          created_at: '2026-10-28T08:00:00Z',
        },
      ];

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string) => {
          assert.equal(endpoint, '/admin/trips');
          return { data: mockTrips } as any;
        };

        const api = new TripsApi();
        const results = await api.getAll();
        assert.equal(results.length, 1);
        assert.equal(results[0].trip_number, 'TRP-101');
        assert.equal(results[0].driver_name, 'Vikram Singh');
        assert.equal(results[0].status, 'ongoing');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('fetches individual trip by id with complete route and company dossier', async () => {
      const mockTrip: AdminTrip = {
        id: 101,
        trip_number: 'TRP-101',
        order_id: 201,
        company_id: 5,
        company_name: 'Metro Logistics',
        driver_id: 12,
        driver_name: 'Vikram Singh',
        driver_phone: '+91 98765 11223',
        driver_license_number: 'KA-0120150009876',
        pickup_location: 'Indiranagar, Bangalore',
        drop_location: 'Whitefield, Bangalore',
        status: 'ongoing',
        trip_amount: 1400,
        driver_share_percent: 30,
        driver_share_amount: 420,
        estimated_duration_minutes: 55,
        estimated_distance_km: 22.4,
        eta: '2026-10-28T09:30:00Z',
        start_time: '2026-10-28T08:35:00Z',
        start_selfie_url: 'https://r2.storage.example.com/selfies/start.jpg',
        created_at: '2026-10-28T08:00:00Z',
      };

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string) => {
          assert.equal(endpoint, '/admin/trips/101');
          return { data: mockTrip } as any;
        };

        const api = new TripsApi();
        const result = await api.getById(101);
        assert.equal(result.id, 101);
        assert.equal(result.driver_phone, '+91 98765 11223');
        assert.equal(result.estimated_duration_minutes, 55);
        assert.equal(result.driver_share_amount, 420);
      } finally {
        apiClient.get = originalGet;
      }
    });
  });

  describe('TripsApi: Driver Assignment & Re-assignment (PRD Section 5.3 & A-06)', () => {
    it('queries available drivers ranked with proximity scoring and shift windows', async () => {
      const mockDrivers = [
        {
          id: 12,
          user_id: 112,
          name: 'Vikram Singh',
          phone: '+91 98765 11223',
          license_number: 'KA-0120150009876',
          status: 'active',
          city: 'Bangalore',
          pincode: '560038',
          proximity_score: 95,
          availability_status: 'available' as const,
        },
      ];

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string, query?: any) => {
          assert.equal(endpoint, '/admin/drivers');
          assert.equal(query.pickup_pincode, '560038');
          return { data: mockDrivers } as any;
        };

        const api = new TripsApi();
        const drivers = await api.getDrivers({ pincode: '560038', district: 'Bengaluru Urban' });
        assert.equal(drivers.length, 1);
        assert.equal(drivers[0].name, 'Vikram Singh');
        assert.equal(drivers[0].availability_status, 'available');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('successfully assigns driver to trip with assignment notes', async () => {
      let capturedPayload: any = null;
      const originalPatch = apiClient.patch;
      try {
        apiClient.patch = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/trips/101/assign');
          capturedPayload = payload;
          return {
            data: {
              id: 101,
              status: 'assigned',
              driver_id: payload.driver_id,
              notes: payload.notes,
            },
          } as any;
        };

        const api = new TripsApi();
        const updated = await api.assignDriver(101, 12, 'Assigned via dispatch priority');
        assert.equal(capturedPayload.driver_id, 12);
        assert.equal(capturedPayload.notes, 'Assigned via dispatch priority');
        assert.equal(updated.status, 'assigned');
        assert.equal(updated.driver_id, 12);
      } finally {
        apiClient.patch = originalPatch;
      }
    });

    it('supports emergency ongoing reassignment with reason audit trail', async () => {
      let capturedPayload: any = null;
      const originalPatch = apiClient.patch;
      try {
        apiClient.patch = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/trips/101/assign');
          capturedPayload = payload;
          return {
            data: {
              id: 101,
              status: 'assigned',
              driver_id: payload.driver_id,
            },
          } as any;
        };

        const api = new TripsApi();
        await api.assignDriver(101, 15, 'Reassigned due to flat tire', {
          allow_ongoing_reassignment: true,
          reassignment_reason: 'Mechanical puncture on Indiranagar flyover',
        });
        assert.equal(capturedPayload.driver_id, 15);
        assert.equal(capturedPayload.allow_ongoing_reassignment, true);
        assert.equal(capturedPayload.reassignment_reason, 'Mechanical puncture on Indiranagar flyover');
      } finally {
        apiClient.patch = originalPatch;
      }
    });
  });

  describe('TripsApi: Live Operations, ETA Overrides & Fare Adjustments (PRD A-06, B-04)', () => {
    it('allows admin manual ETA override with estimated duration updates', async () => {
      let capturedPayload: any = null;
      const originalPatch = apiClient.patch;
      try {
        apiClient.patch = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/trips/101/eta');
          capturedPayload = payload;
          return {
            data: {
              id: 101,
              eta: payload.eta,
              estimated_duration_minutes: payload.estimated_duration_minutes,
            },
          } as any;
        };

        const api = new TripsApi();
        const updated = await api.updateTripEta(101, {
          eta: '2026-10-28T10:15:00Z',
          estimated_duration_minutes: 75,
          notes: 'Heavy traffic on Outer Ring Road',
        });
        assert.equal(capturedPayload.estimated_duration_minutes, 75);
        assert.equal(capturedPayload.eta, '2026-10-28T10:15:00Z');
        assert.equal(updated.estimated_duration_minutes, 75);
      } finally {
        apiClient.patch = originalPatch;
      }
    });

    it('updates trip fare amount before trip closure', async () => {
      let capturedPayload: any = null;
      const originalPatch = apiClient.patch;
      try {
        apiClient.patch = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/trips/101/amount');
          capturedPayload = payload;
          return {
            data: {
              id: 101,
              trip_amount: payload.trip_amount,
              notes: payload.notes,
            },
          } as any;
        };

        const api = new TripsApi();
        const updated = await api.updateTripAmount(101, 1600, 'Route detour agreed with client');
        assert.equal(capturedPayload.trip_amount, 1600);
        assert.equal(capturedPayload.notes, 'Route detour agreed with client');
        assert.equal(updated.trip_amount, 1600);
      } finally {
        apiClient.patch = originalPatch;
      }
    });

    it('starts trip and records verification selfie', async () => {
      let capturedPayload: any = null;
      const originalPost = apiClient.post;
      try {
        apiClient.post = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/trips/101/start');
          capturedPayload = payload;
          return {
            data: {
              id: 101,
              status: 'ongoing',
              start_selfie_url: payload.start_selfie_url,
            },
          } as any;
        };

        const api = new TripsApi();
        const updated = await api.startTrip(101, 'https://r2.storage.example.com/selfies/start.jpg');
        assert.equal(capturedPayload.start_selfie_url, 'https://r2.storage.example.com/selfies/start.jpg');
        assert.equal(updated.status, 'ongoing');
      } finally {
        apiClient.post = originalPost;
      }
    });

    it('cancels trip with mandatory operational reason', async () => {
      let capturedPayload: any = null;
      const originalPatch = apiClient.patch;
      try {
        apiClient.patch = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/trips/101/cancel');
          capturedPayload = payload;
          return {
            data: {
              id: 101,
              status: 'cancelled',
            },
          } as any;
        };

        const api = new TripsApi();
        const updated = await api.cancelTrip(101, 'Client canceled pickup due to meeting reschedule');
        assert.equal(capturedPayload.reason, 'Client canceled pickup due to meeting reschedule');
        assert.equal(updated.status, 'cancelled');
      } finally {
        apiClient.patch = originalPatch;
      }
    });
  });
});
