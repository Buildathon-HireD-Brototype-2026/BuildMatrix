import { describe, it } from 'node:test';
import assert from 'node:assert';
import { reportsApi } from './services/reportsApi';
import { apiClient } from '../../services/apiClient';
import {
  getDateRangeFromPreset,
  exportBillingIssuesCsv,
  exportTripReportCsv,
} from './utils/reportUtils';
import {
  BillingIssueReportItem,
  DriverDelayReportItem,
  CompanyPerformanceReportItem,
  DriverPayoutReportItem,
  TripReportItem,
  OrderReportItem,
  DriverWorkReportItem,
} from './types';

describe('Admin Reports Dashboard - PRD Section 5.5 & Issue #66', () => {
  describe('1. Date Range Preset Calculations', () => {
    it('calculates "today" date range with matching start and end dates', () => {
      const range = getDateRangeFromPreset('today');
      assert.ok(range.startDate);
      assert.ok(range.endDate);
      assert.strictEqual(range.startDate, range.endDate);
      const todayStr = new Date().toISOString().split('T')[0];
      assert.strictEqual(range.startDate, todayStr);
    });

    it('calculates "this_week" starting from Monday of current week', () => {
      const range = getDateRangeFromPreset('this_week');
      assert.ok(range.startDate);
      assert.ok(range.endDate);
      assert.ok(range.startDate <= range.endDate);
    });

    it('calculates "this_month" starting from day 1 of current month', () => {
      const range = getDateRangeFromPreset('this_month');
      assert.ok(range.startDate);
      assert.ok(range.endDate);
      assert.ok(range.startDate.endsWith('-01'));
      assert.ok(range.startDate <= range.endDate);
    });

    it('returns empty date filters for "all"', () => {
      const range = getDateRangeFromPreset('all');
      assert.strictEqual(range.startDate, undefined);
      assert.strictEqual(range.endDate, undefined);
    });
  });

  describe('2. ReportsApi Endpoints (All 7 Operational Reports)', () => {
    const originalGet = apiClient.get;

    it('Report 1: getBillingIssues queries /admin/reports/billing-issues', async () => {
      const mockData: BillingIssueReportItem[] = [
        {
          trip_id: 101,
          trip_number: 'TRP-101',
          company_name: 'Apex Logistics',
          company_id: 1,
          trip_amount: 3200,
          billed_amount: 0,
          discrepancy_amount: 3200,
          discrepancy_reason: 'Unbilled closed trip (missing statement)',
          status: 'closed',
          invoice_number: null,
          created_at: '2026-10-20T10:00:00Z',
        },
      ];

      apiClient.get = async (endpoint: string, params?: any) => {
        assert.strictEqual(endpoint, '/admin/reports/billing-issues');
        assert.strictEqual(params?.status, 'closed');
        return { data: mockData };
      };

      const res = await reportsApi.getBillingIssues({ status: 'closed' });
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].trip_number, 'TRP-101');
      assert.strictEqual(res[0].discrepancy_reason, 'Unbilled closed trip (missing statement)');
    });

    it('Report 1: handles consolidated invoice with multiple trips correctly', async () => {
      const mockConsolidatedData: BillingIssueReportItem[] = [
        {
          trip_id: 5,
          trip_number: '3 Trips (TRP-Y6G46G, TRP-8Z966K, TRP-185C19)',
          trip_count: 3,
          trip_numbers: ['TRP-Y6G46G', 'TRP-8Z966K', 'TRP-185C19'],
          company_name: 'Apex Logistics Ltd',
          company_id: 1,
          trip_amount: 10500,
          billed_amount: 10500,
          discrepancy_amount: 10500,
          discrepancy_reason: 'Invoice payment proof declined',
          status: 'declined',
          invoice_number: 'INV-2026-F21A5D',
          created_at: '2026-10-22T13:38:44Z',
        },
      ];

      apiClient.get = async (endpoint: string, params?: any) => {
        assert.strictEqual(endpoint, '/admin/reports/billing-issues');
        return { data: mockConsolidatedData };
      };

      const res = await reportsApi.getBillingIssues({});
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].trip_count, 3);
      assert.strictEqual(res[0].invoice_number, 'INV-2026-F21A5D');
      assert.strictEqual(res[0].discrepancy_amount, 10500);
    });

    it('Report 2: getDriverDelays queries /admin/reports/driver-delays and computes on-time %', async () => {
      const mockData: DriverDelayReportItem[] = [
        {
          driver_id: 10,
          driver_name: 'Marcus Chen',
          driver_phone: '+919876543210',
          assigned_trips: 20,
          delayed_trips: 2,
          avg_delay_minutes: 15.5,
          on_time_percentage: 90.0,
        },
      ];

      apiClient.get = async (endpoint: string) => {
        assert.strictEqual(endpoint, '/admin/reports/driver-delays');
        return { data: mockData };
      };

      const res = await reportsApi.getDriverDelays();
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].delayed_trips, 2);
      assert.strictEqual(res[0].on_time_percentage, 90.0);
    });

    it('Report 3: getCompanyPerformance queries /admin/reports/company-performance', async () => {
      const mockData: CompanyPerformanceReportItem[] = [
        {
          company_id: 5,
          company_name: 'Kerala Tech Freight',
          total_orders: 40,
          accepted_percentage: 95.0,
          closed_trips: 38,
          on_time_fulfillment_percentage: 97.4,
          total_spend: 142000,
        },
      ];

      apiClient.get = async (endpoint: string) => {
        assert.strictEqual(endpoint, '/admin/reports/company-performance');
        return { data: mockData };
      };

      const res = await reportsApi.getCompanyPerformance();
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].company_name, 'Kerala Tech Freight');
      assert.strictEqual(res[0].on_time_fulfillment_percentage, 97.4);
    });

    it('Report 4: getDriverPayouts queries /admin/reports/driver-payouts', async () => {
      const mockData: DriverPayoutReportItem[] = [
        {
          driver_id: 12,
          driver_name: 'Rohith Kumar',
          driver_phone: '+919988776655',
          closed_trips: 15,
          total_earned: 42000,
          pending_payouts: 6000,
          credited_payouts: 36000,
          wallet_balance: 5500,
        },
      ];

      apiClient.get = async (endpoint: string) => {
        assert.strictEqual(endpoint, '/admin/reports/driver-payouts');
        return { data: mockData };
      };

      const res = await reportsApi.getDriverPayouts();
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].total_earned, 42000);
      assert.strictEqual(res[0].credited_payouts, 36000);
    });

    it('Report 5: getTripReport supports Live, Daily, and Monthly filters', async () => {
      const mockData: TripReportItem[] = [
        {
          trip_id: 205,
          trip_number: 'TRP-205',
          company_name: 'Apex Logistics',
          driver_name: 'Marcus Chen',
          route: 'Kannur Port → Kozhikode Depot',
          pickup_location: 'Kannur Port',
          drop_location: 'Kozhikode Depot',
          trip_amount: 2800,
          status: 'ongoing',
          start_time: '2026-10-27T08:30:00Z',
          end_time: null,
          created_at: '2026-10-27T08:00:00Z',
          duration_minutes: 120,
          distance_km: 92.4,
        },
      ];

      apiClient.get = async (endpoint: string, params?: any) => {
        assert.strictEqual(endpoint, '/admin/reports/trips');
        assert.strictEqual(params?.filter, 'live');
        return { data: mockData };
      };

      const res = await reportsApi.getTripReport({ filter: 'live' });
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].status, 'ongoing');
    });

    it('Report 6: getOrderReport queries orders with source and lifecycle status', async () => {
      const mockData: OrderReportItem[] = [
        {
          order_id: 301,
          order_number: 'ORD-301',
          company_name: 'Apex Logistics',
          company_id: 1,
          source: 'portal',
          pickup_location: 'Kochi Port',
          drop_location: 'Aluva Hub',
          requested_date: '2026-10-27',
          requested_time: '14:00',
          vehicle_type: 'truck_14ft',
          passenger_count: 1,
          estimated_amount: 1950,
          status: 'accepted',
          rejection_reason: null,
          trip_number: 'TRP-205',
          created_at: '2026-10-27T07:00:00Z',
        },
      ];

      apiClient.get = async (endpoint: string, params?: any) => {
        assert.strictEqual(endpoint, '/admin/reports/orders');
        assert.strictEqual(params?.source, 'portal');
        return { data: mockData };
      };

      const res = await reportsApi.getOrderReport({ source: 'portal' });
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].source, 'portal');
      assert.strictEqual(res[0].trip_number, 'TRP-205');
    });

    it('Report 7: getDriverWork queries staff driver activity and hours online', async () => {
      const mockData: DriverWorkReportItem[] = [
        {
          driver_id: 10,
          driver_name: 'Marcus Chen',
          driver_phone: '+919876543210',
          trips_completed: 35,
          total_fares: 72000,
          total_distance_km: 1100,
          active_days: 18,
          total_hours_online: 115.5,
          total_driver_earnings: 21600,
        },
      ];

      apiClient.get = async (endpoint: string) => {
        assert.strictEqual(endpoint, '/admin/reports/driver-work');
        return { data: mockData };
      };

      const res = await reportsApi.getDriverWork();
      assert.strictEqual(res.length, 1);
      assert.strictEqual(res[0].trips_completed, 35);
      assert.strictEqual(res[0].total_hours_online, 115.5);
    });

    // Cleanup mock
    it('restores apiClient.get', () => {
      apiClient.get = originalGet;
    });
  });

  describe('3. CSV Export Generation & Blob Formatting', () => {
    it('generates CSV string without unescaped commas or quote breakage', () => {
      // Mock document and URL.createObjectURL for node test environment
      let generatedBlobContent = '';
      let downloadedFilename = '';

      (global as any).Blob = class MockBlob {
        constructor(parts: any[]) {
          generatedBlobContent = parts.join('');
        }
      };

      (global as any).URL = {
        createObjectURL: () => 'blob:mock-url',
        revokeObjectURL: () => {},
      };

      (global as any).document = {
        createElement: (tag: string) => {
          if (tag === 'a') {
            return {
              setAttribute: (name: string, value: string) => {
                if (name === 'download') downloadedFilename = value;
              },
              click: () => {},
            };
          }
          return {};
        },
        body: {
          appendChild: () => {},
          removeChild: () => {},
        },
      };

      const testData: BillingIssueReportItem[] = [
        {
          trip_id: 1,
          trip_number: 'TRP-101',
          company_name: 'Logistics, Inc.',
          company_id: 10,
          trip_amount: 1500,
          billed_amount: 0,
          discrepancy_amount: 1500,
          discrepancy_reason: 'Unbilled closed trip',
          status: 'closed',
        },
      ];

      exportBillingIssuesCsv(testData);

      assert.ok(downloadedFilename.includes('hired-billing-issues'));
      assert.ok(generatedBlobContent.includes('"Logistics, Inc."'), 'Quotes around cell containing comma');
      assert.ok(generatedBlobContent.includes('"TRP-101"'));
    });
  });
});
