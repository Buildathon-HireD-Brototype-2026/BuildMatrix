import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PayrollApi } from './services/payrollApi';
import { PayrollRecord } from './types';

describe('Admin Payroll & Payout Records Unit Tests (ADM-303)', () => {
  describe('Payout Calculation & Revenue Split Accounting', () => {
    it('accurately verifies that Driver Payout + Platform Share equals Gross Trip Fare', () => {
      const tripFare = 10000;
      const appliedDriverRate = 80; // 80% to driver
      const driverAmount = (tripFare * appliedDriverRate) / 100;
      const platformRate = 100 - appliedDriverRate; // 20% to HireD
      const platformAmount = (tripFare * platformRate) / 100;

      assert.equal(driverAmount, 8000);
      assert.equal(platformAmount, 2000);
      assert.equal(driverAmount + platformAmount, tripFare);
    });

    it('handles custom 30% Driver / 70% HireD split properly', () => {
      const tripFare = 5000;
      const appliedDriverRate = 30;
      const driverAmount = (tripFare * appliedDriverRate) / 100;
      const platformAmount = tripFare - driverAmount;

      assert.equal(driverAmount, 1500);
      assert.equal(platformAmount, 3500);
      assert.equal(driverAmount + platformAmount, tripFare);
    });
  });

  describe('PayrollApi Data Enrichment & Parsing', () => {
    it('enriches payroll records with default fallbacks when context is missing', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        const url = String(input);
        if (url.includes('/admin/trips')) {
          return new Response(JSON.stringify({ data: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 1,
                trip_id: 101,
                driver_id: 7,
                company_id: 2,
                trip_amount: '12000.00',
                applied_rate: '75.00',
                driver_amount: '9000.00',
                platform_amount: '3000.00',
                company_amount: '3000.00',
                total_amount: '12000.00',
                payment_status: 'paid',
                payout_status: 'credited',
                created_at: '2026-10-20T10:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      try {
        const api = new PayrollApi();
        const records = await api.getAll();

        assert.equal(records.length, 1);
        const record = records[0];
        assert.equal(record.id, 1);
        assert.equal(record.trip_id, 101);
        assert.equal(record.driver_id, 7);
        assert.equal(record.trip_amount, 12000);
        assert.equal(record.applied_rate, 75);
        assert.equal(record.driver_amount, 9000);
        assert.equal(record.platform_amount, 3000);
        assert.equal(record.payment_status, 'paid');
        assert.equal(record.payout_status, 'credited');
        assert.match(record.trip_number || '', /TRP-101/);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('correctly retrieves record by ID with fallback support', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input) => {
        const url = String(input);
        if (url.includes('/admin/trips')) {
          return new Response(JSON.stringify({ data: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/admin/payroll/1')) {
          return new Response(
            JSON.stringify({
              data: {
                id: 1,
                trip_id: 101,
                driver_id: 7,
                company_id: 2,
                trip_amount: 10000,
                applied_rate: 80,
                driver_amount: 8000,
                platform_amount: 2000,
                payment_status: 'pending',
                payout_status: 'credited',
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      };

      try {
        const api = new PayrollApi();
        const record = await api.getById(1);

        assert.ok(record);
        assert.equal(record?.id, 1);
        assert.equal(record?.driver_amount, 8000);
        assert.equal(record?.platform_amount, 2000);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
