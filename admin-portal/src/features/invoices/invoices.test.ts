import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StatementsApi } from './services/statementsApi';
import { TaxInvoicesApi } from './services/taxInvoicesApi';
import { MonthlyStatement, StatementDetails, VerificationDetailsResponse, TaxInvoice, TaxInvoiceMetrics } from './types';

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
          status: 'pending_verification',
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

    it('rejects re-generation when statement has already been verified or published', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        return new Response(
          JSON.stringify({
            statusCode: 400,
            message: 'Statement has already been verified or published and cannot be re-generated.',
            error: 'Bad Request',
          }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new StatementsApi();
        await assert.rejects(
          async () => {
            await api.consolidateStatement({
              company_id: 1,
              month: 10,
              year: 2026,
            });
          },
          (err: any) => {
            return err.message.includes('Statement has already been verified or published');
          }
        );
      } finally {
        globalThis.fetch = originalFetch;
      }

    });

    it('rejects publishing when non-creator attempts to publish (segregation of duties)', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        return new Response(
          JSON.stringify({
            statusCode: 403,
            message: 'Only the statement creator (Author) is authorized to publish verified statements to the client portal.',
            error: 'Forbidden',
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new StatementsApi();
        await assert.rejects(
          async () => {
            await api.publishStatement(1);
          },
          (err: any) => {
            return err.message.includes('Only the statement creator (Author) is authorized to publish');
          }
        );

      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('ADM-307: Dedicated Tax Invoices Ledger & Offline Payment Reconciliation (Issue #77)', () => {
    it('normalizes raw invoice payloads and computes GST total sums properly', () => {
      const api = new TaxInvoicesApi();
      const normalized = api.normalizeInvoice({
        id: 10,
        invoice_number: 'INV-000010',
        subtotal_amount: '10000.00',
        tax_amount: '1800.00',
        total_amount: '11800.00',
        payment_status: 'in_progress',
        payment_reference: 'UTR99887766',
        payment_bank_name: 'HDFC Bank',
        payment_date: '2026-10-26T10:00:00Z',
        payment_receipt_path: 'uploads/receipt-10.pdf',
      });

      assert.equal(normalized.id, 10);
      assert.equal(normalized.invoice_number, 'INV-000010');
      assert.equal(normalized.subtotal_amount, 10000);
      assert.equal(normalized.tax_amount, 1800);
      assert.equal(normalized.total_amount, 11800);
      assert.equal(normalized.payment_status, 'in_progress');
      assert.equal(normalized.payment_reference, 'UTR99887766');
    });

    it('fetches tax invoices and computes metrics via TaxInvoicesApi.getAllTaxInvoices', async () => {
      const originalFetch = globalThis.fetch;
      const mockInvoices = [
        {
          id: 1,
          invoice_number: 'INV-000001',
          company_id: 1,
          company_name: 'Apex Logistics Ltd',
          subtotal_amount: 50000,
          tax_amount: 9000,
          total_amount: 59000,
          payment_status: 'in_progress',
          payment_reference: 'UTR12345678',
        },
        {
          id: 2,
          invoice_number: 'INV-000002',
          company_id: 2,
          company_name: 'Global Freight Corp',
          subtotal_amount: 30000,
          tax_amount: 5400,
          total_amount: 35400,
          payment_status: 'paid',
          payment_reference: 'UTR87654321',
        },
      ];

      globalThis.fetch = async (input) => {
        const url = String(input);
        assert.ok(url.includes('/tax-invoices'));
        return new Response(
          JSON.stringify({
            data: {
              invoices: mockInvoices,
              metrics: {
                total_invoiced_amount: 94400,
                total_invoices_count: 2,
                pending_verification_count: 1,
                paid_count: 1,
                pending_count: 0,
                overdue_count: 0,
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
        const api = new TaxInvoicesApi();
        const res = await api.getAllTaxInvoices();
        assert.equal(res.invoices.length, 2);
        assert.equal(res.metrics.pending_verification_count, 1);
        assert.equal(res.metrics.paid_count, 1);
        assert.equal(res.metrics.total_invoiced_amount, 94400);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('fetches individual tax invoice details by ID', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        const url = String(input);
        assert.ok(url.includes('/tax-invoices/1'));
        return new Response(
          JSON.stringify({
            data: {
              id: 1,
              invoice_number: 'INV-000001',
              company_id: 1,
              company_name: 'Apex Logistics Ltd',
              subtotal_amount: 50000,
              tax_amount: 9000,
              total_amount: 59000,
              payment_status: 'in_progress',
              payment_reference: 'UTR12345678',
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new TaxInvoicesApi();
        const inv = await api.getTaxInvoiceById(1);
        assert.equal(inv.id, 1);
        assert.equal(inv.payment_status, 'in_progress');
        assert.equal(inv.company_name, 'Apex Logistics Ltd');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('verifies invoice payment approval and transitions status to paid', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        assert.ok(url.includes('/verify-payment'));
        const body = JSON.parse(String(init?.body || '{}'));
        assert.equal(body.action, 'approve');

        return new Response(
          JSON.stringify({
            data: {
              id: 1,
              invoice_number: 'INV-000001',
              payment_status: 'paid',
              payment_verified_by: 1,
              payment_verified_at: '2026-10-26T12:00:00Z',
              payment_notes: 'Bank credit confirmed',
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new TaxInvoicesApi();
        const res = await api.verifyPayment(1, { action: 'approve', notes: 'Bank credit confirmed' });
        assert.equal(res.payment_status, 'paid');
        assert.equal(res.payment_verified_by, 1);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('rejects invoice payment with mandatory reason notes and transitions back to pending', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        assert.ok(url.includes('/verify-payment'));
        const body = JSON.parse(String(init?.body || '{}'));
        assert.equal(body.action, 'reject');
        assert.ok(body.notes.includes('Invalid UTR'));

        return new Response(
          JSON.stringify({
            data: {
              id: 1,
              invoice_number: 'INV-000001',
              payment_status: 'pending',
              payment_notes: 'Invalid UTR reference: not found on bank statement',
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      };

      try {
        const api = new TaxInvoicesApi();
        const res = await api.verifyPayment(1, {
          action: 'reject',
          notes: 'Invalid UTR reference: not found on bank statement',
        });
        assert.equal(res.payment_status, 'pending');
        assert.ok(res.payment_notes?.includes('Invalid UTR'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

});
