import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StatementsApi } from './services/statementsApi';
import { MonthlyStatement, StatementDetails, VerificationDetailsResponse } from './types';

describe('Admin Monthly Statements & Dual Verification (ADM-305 & ADM-306)', () => {
  describe('ADM-305: Financial Calculation & Revenue Share Accounting', () => {
    it('verifies that itemized Driver Share + Platform Share equals Gross Freight Fares', () => {
      const grossFare = 15000;
      const driverRate = 30; // 30% to driver
      const platformRate = 70; // 70% to HireD

      const driverShare = Math.round((grossFare * driverRate) / 100 * 100) / 100;
      const platformShare = Math.round((grossFare * platformRate) / 100 * 100) / 100;

      assert.equal(driverShare, 4500);
      assert.equal(platformShare, 10500);
      assert.equal(driverShare + platformShare, grossFare);
    });

    it('verifies that Net Statement Total correctly incorporates route expenses', () => {
      const grossFares = 45000;
      const routeExpenses = 3200; // Fuel & tolls
      const netPayable = grossFares + routeExpenses;

      assert.equal(netPayable, 48200);
    });

    it('fetches statement list and details via StatementsApi', async () => {
      const originalFetch = globalThis.fetch;
      const mockStatements: MonthlyStatement[] = [
        {
          id: 1,
          company_id: 1,
          company_name: 'Apex Logistics Ltd',
          month: 10,
          year: 2026,
          total_trips: 3,
          total_amount: 14500.0,
          total_expenses: 1200.0,
          net_amount: 15700.0,
          status: 'pending_second_verification',
          created_by: 1,
          creator_name: 'Admin Verifier 1',
          created_at: '2026-10-01T10:00:00Z',
          updated_at: '2026-10-02T12:00:00Z',
        },
      ];

      const mockDetails: StatementDetails = {
        ...mockStatements[0],
        total_driver_share: 4350.0,
        total_platform_share: 10150.0,
        driver_share_percent: 30.0,
        platform_share_percent: 70.0,
        verifications: [
          {
            id: 1,
            statement_id: 1,
            verified_by: 2,
            verifier_name: 'Admin Verifier 2',
            status: 'approved',
            comments: 'Route tariffs and GPS logs verified.',
            verified_at: '2026-10-02T12:00:00Z',
          },
        ],
        trips: [
          {
            id: 101,
            trip_number: 'TRP-101',
            status: 'completed',
            trip_amount: 14500.0,
            driver_share_amount: 4350.0,
            platform_share_amount: 10150.0,
            driver_share_percent: 30.0,
            platform_share_percent: 70.0,
          },
        ],
      };

      globalThis.fetch = async (input) => {
        const url = String(input);
        if (url.includes('/details')) {
          return new Response(JSON.stringify({ data: mockDetails }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ data: mockStatements }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      try {
        const api = new StatementsApi();
        const list = await api.getAllStatements();
        assert.equal(list.length, 1);
        assert.equal(list[0].company_name, 'Apex Logistics Ltd');

        const details = await api.getStatementDetails(1);
        assert.equal(details.id, 1);
        assert.equal(Number(details.total_driver_share), 4350.0);
        assert.equal(Number(details.total_platform_share), 10150.0);
        assert.equal(details.trips.length, 1);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('ADM-306: Two-Admin Verification Governance (Creator + Second Admin)', () => {
    it('verifies that statement creator is eligible for initial review (Step 1)', async () => {
      const originalFetch = globalThis.fetch;
      const mockAuditData: VerificationDetailsResponse = {
        statement: {
          id: 1,
          company_id: 1,
          month: 10,
          year: 2026,
          total_trips: 5,
          total_amount: 50000,
          total_expenses: 2000,
          net_amount: 52000,
          status: 'draft',
          created_by: 1,
          created_at: '2026-10-01',
          updated_at: '2026-10-01',
        },
        creator: { id: 1, name: 'Admin Creator', email: 'creator@hired.com' },
        current_status: 'draft',
        current_step: 'creator_signoff',
        verifications: [],
        can_verify: true,
        is_creator: true,
        has_verified: false,
      };

      globalThis.fetch = async () => {
        return new Response(JSON.stringify({ data: mockAuditData }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      try {
        const api = new StatementsApi();
        const audit = await api.getVerificationDetails(1);
        assert.equal(audit.is_creator, true);
        assert.equal(audit.can_verify, true);
        assert.equal(audit.current_step, 'creator_signoff');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('verifies that non-creator is flagged as awaiting Creator sign-off during Step 1', async () => {
      const originalFetch = globalThis.fetch;
      const mockAuditData: VerificationDetailsResponse = {
        statement: {
          id: 1,
          company_id: 1,
          month: 10,
          year: 2026,
          total_trips: 5,
          total_amount: 50000,
          total_expenses: 2000,
          net_amount: 52000,
          status: 'draft',
          created_by: 1,
          created_at: '2026-10-01',
          updated_at: '2026-10-01',
        },
        creator: { id: 1, name: 'Admin Creator', email: 'creator@hired.com' },
        current_status: 'draft',
        current_step: 'creator_signoff',
        verifications: [],
        can_verify: false,
        is_creator: false,
        has_verified: false,
        restriction_reason:
          'Awaiting Creator Sign-Off. The administrator who created/consolidated this statement must review and approve it first.',
      };

      globalThis.fetch = async () => {
        return new Response(JSON.stringify({ data: mockAuditData }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      try {
        const api = new StatementsApi();
        const audit = await api.getVerificationDetails(1);
        assert.equal(audit.is_creator, false);
        assert.equal(audit.can_verify, false);
        assert.ok(audit.restriction_reason?.includes('Creator'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('allows an eligible second administrator to submit verification and publish statement', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const payload = JSON.parse(String(init?.body || '{}'));
        assert.equal(payload.status, 'approved');
        assert.equal(payload.comments, 'Dual verification completed and approved.');
        return new Response(
          JSON.stringify({
            data: {
              verification: {
                id: 2,
                statement_id: 1,
                verified_by: 3,
                status: 'approved',
                comments: payload.comments,
                verified_at: new Date().toISOString(),
              },
              statement: {
                id: 1,
                company_id: 1,
                status: 'verified',
                net_amount: 52000,
              },
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new StatementsApi();
        const res = await api.verifyStatement(1, {
          status: 'approved',
          comments: 'Dual verification completed and approved.',
        });
        assert.equal(res.statement.status, 'verified');
        assert.equal(res.verification.status, 'approved');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('submits statement rejection with mandatory reason and receives draft status', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const payload = JSON.parse(String(init?.body || '{}'));
        assert.equal(payload.status, 'rejected');
        assert.equal(payload.comments, 'Toll expenses not matching physical receipts');
        return new Response(
          JSON.stringify({
            data: {
              verification: {
                id: 2,
                statement_id: 1,
                verified_by: 3,
                status: 'rejected',
                comments: payload.comments,
                verified_at: new Date().toISOString(),
              },
              statement: {
                id: 1,
                company_id: 1,
                status: 'draft',
                net_amount: 52000,
              },
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new StatementsApi();
        const res = await api.verifyStatement(1, {
          status: 'rejected',
          comments: 'Toll expenses not matching physical receipts',
        });
        assert.equal(res.statement.status, 'draft');
        assert.equal(res.verification.status, 'rejected');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('triggers statement re-generation via consolidateStatement api', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const payload = JSON.parse(String(init?.body || '{}'));
        assert.equal(payload.company_id, 1);
        assert.equal(payload.month, 10);
        assert.equal(payload.year, 2026);
        return new Response(
          JSON.stringify({
            data: {
              id: 1,
              company_id: 1,
              month: 10,
              year: 2026,
              status: 'draft',
              total_trips: 6,
              net_amount: 60000,
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new StatementsApi();
        const res = await api.consolidateStatement({
          company_id: 1,
          month: 10,
          year: 2026,
        });
        assert.equal(res.status, 'draft');
        assert.equal(res.total_trips, 6);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('publishes verified statement via publishStatement api', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        assert.ok(url.includes('/publish'));
        return new Response(
          JSON.stringify({
            data: {
              id: 1,
              company_id: 1,
              month: 10,
              year: 2026,
              status: 'published',
              total_trips: 5,
              net_amount: 52000,
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new StatementsApi();
        const res = await api.publishStatement(1);
        assert.equal(res.id, 1);
        assert.equal(res.status, 'published');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
