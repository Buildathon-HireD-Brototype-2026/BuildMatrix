import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminLoginSchema } from '../src/features/auth/validation/auth.schema';
import { OrdersApi } from '../src/features/orders/services/ordersApi';
import { TripsApi } from '../src/features/trips/services/tripsApi';
import { statementsApi } from '../src/features/invoices/services/statementsApi';
import { apiClient } from '../src/services/apiClient';

describe('Admin Complete User Workflow E2E Integration (Technical Guidelines Section 19.2)', () => {
  it('executes full sequential lifecycle: Login → View Order → Accept Order → Assign Driver → Monitor Trip → Generate Statement → Verify Statement → Publish Statement', async () => {
    // Step 1: Login validation
    const loginCredentials = {
      email: 'admin@hired.com',
      password: 'AdminPassword123!',
    };
    const validCredentials = adminLoginSchema.safeParse(loginCredentials);
    assert.equal(validCredentials.success, true, 'Admin credentials must validate successfully against Zod schema');

    // Step 2: View Order (inbox listing and details)
    let capturedOrderAction = '';
    const ordersApi = new OrdersApi();
    const originalGet = apiClient.get;
    const originalPost = apiClient.post;
    const originalPatch = apiClient.patch;

    try {
      apiClient.get = async (endpoint: string) => {
        if (endpoint.startsWith('/admin/orders/101')) {
          return {
            data: {
              id: 101,
              company_id: 1,
              company_name: 'Metro Logistics',
              pickup_location: 'Indiranagar 100ft Rd',
              drop_location: 'Whitefield ITPL',
              status: 'received',
              trip_amount: 1500,
            },
          } as any;
        }
        if (endpoint.startsWith('/admin/trips/301')) {
          return {
            data: {
              id: 301,
              order_id: 101,
              company_id: 1,
              driver_id: 42,
              driver_name: 'Rajesh Kumar',
              status: 'ongoing',
              eta: '2026-10-28T10:30:00Z',
              progressPercent: 65,
            },
          } as any;
        }
        return { data: [] } as any;
      };

      const order = await ordersApi.getById(101);
      assert.equal(order.id, 101);
      assert.equal(order.status, 'received');

      // Step 3: Accept Order (transitions order to accepted, triggers trip creation)
      apiClient.post = async (endpoint: string, _payload: any) => {
        if (endpoint === '/admin/orders/101/accept') {
          capturedOrderAction = 'accepted';
          return {
            data: {
              order: {
                id: 101,
                status: 'accepted',
              },
              trip: {
                id: 301,
              },
            },
          } as any;
        }
        if (endpoint === '/admin/statements/consolidate') {
          return {
            data: {
              id: 501,
              company_id: 1,
              month: 10,
              year: 2026,
              total_trips: 1,
              total_amount: 1500,
              net_amount: 1500,
              status: 'draft',
              verification_count: 0,
            },
          } as any;
        }
        if (endpoint === '/admin/statements/501/verify') {
          return {
            data: {
              statement: {
                id: 501,
                status: 'verified',
                verification_count: 2,
              },
            },
          } as any;
        }
        if (endpoint === '/admin/statements/501/publish') {
          return {
            data: {
              id: 501,
              status: 'published',
            },
          } as any;
        }
        return { data: {} } as any;
      };

      const acceptedResult = await ordersApi.accept(101, {
        vehicle_type: 'sedan',
        driver_share_percent: 30,
        trip_amount: 1500,
      });
      assert.equal(capturedOrderAction, 'accepted');
      assert.equal(acceptedResult.order.status, 'accepted');

      // Step 4: Assign Driver to Trip
      let assignedDriverId = 0;
      apiClient.patch = async (endpoint: string, payload: any) => {
        if (endpoint === '/admin/trips/301/assign') {
          assignedDriverId = payload.driver_id;
          return {
            data: {
              id: 301,
              driver_id: payload.driver_id,
              status: 'assigned',
            },
          } as any;
        }
        if (endpoint === '/admin/trips/301/eta') {
          return {
            data: {
              id: 301,
              eta: payload.eta,
              estimated_duration_minutes: payload.estimated_duration_minutes,
            },
          } as any;
        }
        return { data: {} } as any;
      };

      const tripsApi = new TripsApi();
      const assignedTrip = await tripsApi.assignDriver(301, 42, 'Assigned primary driver');
      assert.equal(assignedDriverId, 42);
      assert.equal(assignedTrip.status, 'assigned');

      // Step 5: Monitor Trip & Manual ETA Override
      const liveTrip = await tripsApi.getById(301);
      assert.equal(liveTrip.status, 'ongoing');
      assert.equal(liveTrip.driver_name, 'Rajesh Kumar');

      const updatedEtaTrip = await tripsApi.updateTripEta(301, {
        eta: '2026-10-28T10:45:00Z',
        estimated_duration_minutes: 60,
        notes: 'Congestion on Marathahalli route',
      });
      assert.equal(updatedEtaTrip.estimated_duration_minutes, 60);

      // Step 6: Generate Statement (Consolidate closed trips into billing statement draft)
      const statement = await statementsApi.consolidateStatement({
        company_id: 1,
        month: 10,
        year: 2026,
      });
      assert.equal(statement.id, 501);
      assert.equal(statement.status, 'draft');
      assert.equal(statement.total_amount, 1500);

      // Step 7: Verify Statement (Dual-admin second person sign-off)
      const verificationResult = await statementsApi.verifyStatement(501, {
        notes: 'Reviewed against delivery confirmation and GPS telemetry',
      });
      assert.equal(verificationResult.statement.status, 'verified');
      assert.equal(verificationResult.statement.verification_count, 2);

      // Step 8: Publish Statement (Makes statement available to enterprise corporate partner)
      const publishedStatement = await statementsApi.publishStatement(501);
      assert.equal(publishedStatement.status, 'published');
    } finally {
      apiClient.get = originalGet;
      apiClient.post = originalPost;
      apiClient.patch = originalPatch;
    }
  });
});
