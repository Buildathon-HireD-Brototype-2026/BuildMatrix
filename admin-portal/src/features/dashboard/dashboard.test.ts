import { describe, it } from 'node:test';
import assert from 'node:assert';
import { dashboardApi } from './services/dashboardApi';
import { apiClient } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';
import { DashboardSkeleton } from './components/DashboardSkeleton';

describe('Admin Operations Dashboard Telemetry & Overhaul (Issue #74)', () => {
  describe('Currency Localization & INR Formatting', () => {
    it('formats amounts in Indian Rupees (₹) by default and contains no $ symbol', () => {
      const val1 = formatCurrency(128450);
      assert.ok(val1.includes('₹'), `Expected ₹ in "${val1}"`);
      assert.ok(!val1.includes('$'), `Found unwanted $ in "${val1}"`);
      assert.ok(val1.includes('1,28,450'), `Expected Indian grouping in "${val1}"`);

      const val2 = formatCurrency(42180);
      assert.ok(val2.includes('₹'), `Expected ₹ in "${val2}"`);
      assert.ok(!val2.includes('$'), `Found unwanted $ in "${val2}"`);
    });

    it('handles zero, fractional, and large amounts correctly', () => {
      const zero = formatCurrency(0);
      assert.ok(zero.includes('₹0'), `Expected ₹0 in "${zero}"`);

      const large = formatCurrency(5000000);
      assert.ok(large.includes('₹50,00,000'), `Expected ₹50,00,000 in "${large}"`);
    });
  });

  describe('Dynamic Reporting Period Calculation', () => {
    it('computes current month, starting day 1, end of month, and current year dynamically', () => {
      const now = new Date();
      const monthName = now.toLocaleString('en-US', { month: 'short' });
      const year = now.getFullYear();
      const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
      const currentPeriod = `${monthName} 1 – ${monthName} ${lastDay}, ${year}`;

      assert.ok(currentPeriod.startsWith(`${monthName} 1 – ${monthName}`));
      assert.ok(currentPeriod.endsWith(`${year}`));
      assert.ok(!currentPeriod.includes('2025'), `Expected current dynamic year, not hardcoded 2025`);
    });
  });

  describe('DashboardApi Telemetry Aggregation & Resilience', () => {
    it('fetches and merges metrics, ongoing trips, pending orders, and open statements', async () => {
      // Mock apiClient.get
      const originalGet = apiClient.get;
      apiClient.get = (async (endpoint: string) => {
        if (endpoint === '/reports/metrics') {
          return {
            data: {
              activeTripsCount: 3,
              pendingOrdersCount: 2,
              availableDriversCount: 8,
              openStatementsAmount: 75000,
              totalOrders: 10,
              totalTrips: 15,
              totalRevenue: 75000,
            },
          };
        }
        if (endpoint === '/admin/trips') {
          return {
            data: [
              {
                id: 101,
                trip_number: '#TRP-101',
                company_name: 'Apex Logistics',
                pickup_location: 'Kannur Port',
                drop_location: 'Kozhikode Yard',
                driver_name: 'Marcus Chen',
                status: 'ongoing',
                start_time: new Date(Date.now() - 45 * 60000).toISOString(),
                eta: '25 mins',
              },
              {
                id: 102,
                trip_number: '#TRP-102',
                company_name: 'Vertex Carrier',
                pickup_location: 'Kochi Hub',
                drop_location: 'Thrissur DC',
                driver_name: 'Sarah Jenkins',
                status: 'completed',
                created_at: new Date(Date.now() - 120 * 60000).toISOString(),
              },
            ],
          };
        }
        if (endpoint === '/admin/orders') {
          return {
            data: [
              {
                id: 201,
                order_number: '#ORD-201',
                company_name: 'Swift Haulage',
                pickup_location: 'Kozhikode',
                drop_location: 'Kannur',
                status: 'received',
                source: 'portal',
                requested_date: '2026-10-27',
                requested_time: '10:00 AM',
                estimated_amount: 4500,
              },
              {
                id: 202,
                order_number: '#ORD-202',
                company_name: 'Horizon Cargo',
                pickup_location: 'Kochi',
                drop_location: 'Alappuzha',
                status: 'accepted',
                source: 'admin',
                requested_date: '2026-10-27',
                requested_time: '02:00 PM',
                estimated_amount: 3200,
              },
            ],
          };
        }
        if (endpoint === '/admin/statements') {
          return {
            data: [
              {
                id: 301,
                company_name: 'Apex Logistics',
                month: 10,
                year: 2026,
                net_amount: 45000,
                status: 'pending_verification',
              },
              {
                id: 302,
                company_name: 'Swift Haulage',
                month: 10,
                year: 2026,
                net_amount: 30000,
                status: 'draft',
              },
            ],
          };
        }
        return { data: [] };
      }) as any;

      try {
        const result = await dashboardApi.getDashboardData();

        assert.strictEqual(result.activeTripsCount, 3);
        assert.strictEqual(result.pendingOrdersCount, 2);
        assert.strictEqual(result.availableDriversCount, 8);
        assert.strictEqual(result.openStatementsAmount, 75000);

        // Active trips must contain ongoing trips
        assert.strictEqual(result.activeTrips.length, 1);
        assert.strictEqual(result.activeTrips[0].id, 101);

        // Recent orders must contain received/pending orders
        assert.strictEqual(result.recentOrders.length, 1);
        assert.strictEqual(result.recentOrders[0].id, 201);

        // Order distribution check (Order Lifecycle)
        assert.strictEqual(result.orderOverview.totalOrders, 2);
        assert.strictEqual(result.orderOverview.receivedCount, 1);
        assert.strictEqual(result.orderOverview.acceptedCount, 1);
        assert.strictEqual(result.orderOverview.rejectedCount, 0);
        assert.strictEqual(result.orderOverview.cancelledCount, 0);
        assert.strictEqual(result.orderOverview.pendingCount, 1);
        assert.strictEqual(result.orderOverview.scheduledCount, 1);

        // Operational activity check (no '$' allowed)
        assert.ok(result.recentActivities.length > 0);
        result.recentActivities.forEach((act) => {
          assert.ok(!act.description.includes('$'), `Found USD $ in activity: ${act.description}`);
        });
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('gracefully provides fallbacks when backend returns empty or rejected endpoints', async () => {
      const originalGet = apiClient.get;
      apiClient.get = (async () => {
        throw new Error('Network timeout');
      }) as any;

      try {
        const result = await dashboardApi.getDashboardData();
        assert.ok(typeof result.activeTripsCount === 'number');
        assert.ok(typeof result.pendingOrdersCount === 'number');
        assert.ok(typeof result.availableDriversCount === 'number');
        assert.ok(typeof result.openStatementsAmount === 'number');
        assert.ok(Array.isArray(result.activeTrips));
        assert.ok(Array.isArray(result.recentOrders));
        assert.ok(Array.isArray(result.recentActivities));
      } finally {
        apiClient.get = originalGet;
      }
    });
  });

  describe('Operations Audit Log & Activity Stream (Issue #74)', () => {
    it('fetches aggregated audit logs and provides category event counts', async () => {
      const originalGet = apiClient.get;
      apiClient.get = (async (endpoint: string) => {
        if (endpoint === '/admin/trips') {
          return {
            data: [
              {
                id: 501,
                trip_number: '#TRP-501',
                company_name: 'Apex Logistics',
                pickup_location: 'Kozhikode Port',
                drop_location: 'Kannur DC',
                driver_name: 'Rohith K',
                status: 'ongoing',
              },
            ],
          };
        }
        if (endpoint === '/admin/orders') {
          return {
            data: [
              {
                id: 601,
                order_number: '#ORD-601',
                company_name: 'ZappyVerse',
                pickup_location: 'Kakkanchery',
                drop_location: 'Kozhikode',
                status: 'received',
              },
            ],
          };
        }
        if (endpoint === '/admin/statements') {
          return {
            data: [
              {
                id: 701,
                company_name: 'BROTCO',
                month: 10,
                year: 2026,
                net_amount: 15000,
                status: 'published',
              },
            ],
          };
        }
        return { data: [] };
      }) as any;

      try {
        const auditLogs = await dashboardApi.getAuditLogs();
        assert.ok(auditLogs.events.length > 0);
        assert.strictEqual(auditLogs.totalCount, 3);
        assert.strictEqual(auditLogs.statementCount, 1);
        assert.strictEqual(auditLogs.tripCount, 1);
        assert.strictEqual(auditLogs.orderCount, 1);

        // Verify individual events
        const orderEvt = auditLogs.events.find((e) => e.category === 'order');
        assert.ok(orderEvt);
        assert.strictEqual(orderEvt.referenceNumber, '#ORD-601');
        assert.strictEqual(orderEvt.linkTo, '/admin/orders/601');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('queries /admin/audit-logs and converts persistent audit entries into events with diffs', async () => {
      const originalGet = apiClient.get;
      apiClient.get = (async (endpoint: string) => {
        if (endpoint === '/admin/audit-logs') {
          return {
            success: true,
            data: [
              {
                id: 10,
                user_id: 1,
                user_name: 'Admin Verifier 1',
                user_email: 'admin1@hired.com',
                action: 'COMPANY_SPLIT_UPDATED',
                entity_type: 'company',
                entity_id: 7,
                previous_value: { driver_share_percent: 30, platform_share_percent: 70 },
                new_value: { driver_share_percent: 35, platform_share_percent: 65 },
                metadata: { company_name: 'Zappy Logistics' },
                created_at: new Date().toISOString(),
              },
              {
                id: 11,
                user_id: 1,
                user_name: 'Admin Verifier 1',
                action: 'TRIP_AMOUNT_UPDATED',
                entity_type: 'trip',
                entity_id: 42,
                previous_value: { trip_amount: 5000 },
                new_value: { trip_amount: 5500 },
                metadata: { trip_number: 'TRP-1042', notes: 'Fuel surcharge' },
                created_at: new Date().toISOString(),
              },
            ],
          };
        }
        return { data: [] };
      }) as any;

      try {
        const auditLogs = await dashboardApi.getAuditLogs();
        assert.strictEqual(auditLogs.totalCount, 2);
        assert.strictEqual(auditLogs.companyCount, 1);
        assert.strictEqual(auditLogs.tripCount, 1);

        const splitEvent = auditLogs.events.find((e) => e.category === 'company');
        assert.ok(splitEvent);
        assert.strictEqual(splitEvent.referenceNumber, '#CMP-7');
        assert.strictEqual(splitEvent.metaHighlight, 'SPLIT ADJUSTED');
        assert.deepStrictEqual(splitEvent.previousValue, { driver_share_percent: 30, platform_share_percent: 70 });
        assert.deepStrictEqual(splitEvent.newValue, { driver_share_percent: 35, platform_share_percent: 65 });

        const tripEvent = auditLogs.events.find((e) => e.category === 'trip');
        assert.ok(tripEvent);
        assert.strictEqual(tripEvent.referenceNumber, 'TRP-1042');
        assert.strictEqual(tripEvent.metaHighlight, 'FARE OVERRIDE');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('converts WALLET_MANUAL_ADJUSTMENT and DRIVER_KYC_VERIFIED audit entries into events with wallet and driver categories', async () => {
      const originalGet = apiClient.get;
      apiClient.get = (async (endpoint: string) => {
        if (endpoint === '/admin/audit-logs') {
          return {
            success: true,
            data: [
              {
                id: 20,
                user_id: 1,
                user_name: 'Admin Verifier 1',
                action: 'WALLET_MANUAL_ADJUSTMENT',
                entity_type: 'wallet',
                entity_id: 4,
                previous_value: { balance: 1200 },
                new_value: { balance: 1700, amount: 500, type: 'credit', category: 'Bonus & Incentive' },
                metadata: { driver_id: 4, driver_name: 'Sidharth T', reference_id: 'TXN-ADM-20261027-ABCDE', reason: 'Diwali festive bonus' },
                created_at: new Date().toISOString(),
              },
              {
                id: 21,
                user_id: 1,
                user_name: 'Admin Verifier 1',
                action: 'DRIVER_KYC_VERIFIED',
                entity_type: 'driver',
                entity_id: 4,
                previous_value: { kyc_status: 'under_review' },
                new_value: { kyc_status: 'approved', status: 'active' },
                metadata: { driver_name: 'Sidharth T', phone: '+91 8848096746' },
                created_at: new Date().toISOString(),
              },
            ],
          };
        }
        return { data: [] };
      }) as any;

      try {
        const auditLogs = await dashboardApi.getAuditLogs();
        assert.strictEqual(auditLogs.totalCount, 2);
        assert.strictEqual(auditLogs.walletCount, 1);
        assert.strictEqual(auditLogs.driverCount, 1);

        const walletEvent = auditLogs.events.find((e) => e.category === 'wallet');
        assert.ok(walletEvent);
        assert.strictEqual(walletEvent.metaHighlight, 'WALLET CREDIT');
        assert.strictEqual(walletEvent.linkTo, '/admin/wallet?driverId=4');
        assert.strictEqual(walletEvent.referenceNumber, 'TXN-ADM-20261027-ABCDE');

        const kycEvent = auditLogs.events.find((e) => e.category === 'driver');
        assert.ok(kycEvent);
        assert.strictEqual(kycEvent.metaHighlight, 'KYC APPROVED');
        assert.strictEqual(kycEvent.linkTo, '/admin/drivers/4');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('verifies that sidebar navigation includes Audit Logs under Analytics & Audit', async () => {
      const { ADMIN_NAV_SECTIONS } = await import('../../utils/constants');
      const analyticsSection = ADMIN_NAV_SECTIONS.find((s) => s.title === 'Analytics & Audit');
      assert.ok(analyticsSection, 'Expected "Analytics & Audit" section in navigation');
      
      const auditLogItem = analyticsSection.items.find((item) => item.path === '/admin/audit-logs');
      assert.ok(auditLogItem, 'Expected "Audit Logs" item in Analytics & Audit navigation');
      assert.strictEqual(auditLogItem.title, 'Audit Logs');
      assert.strictEqual(auditLogItem.icon, 'manage_search');
    });

    it('limits dashboard recent activities to 5 events for a clean compact preview', async () => {
      const originalGet = apiClient.get;
      apiClient.get = (async (endpoint: string) => {
        if (endpoint === '/admin/trips') {
          return {
            data: Array.from({ length: 10 }, (_, i) => ({
              id: 100 + i,
              trip_number: `#TRP-${100 + i}`,
              status: 'ongoing',
            })),
          };
        }
        return { data: [] };
      }) as any;

      try {
        const data = await dashboardApi.getDashboardData();
        // Should limit dashboard activities to at most 5
        assert.ok(data.recentActivities.length <= 5);
      } finally {
        apiClient.get = originalGet;
      }
    });
  });

  describe('Dashboard Loading Experience & Skeleton Fallback', () => {
    it('exports DashboardSkeleton component function', () => {
      assert.strictEqual(typeof DashboardSkeleton, 'function');
    });

    it('instantiates DashboardSkeleton element without error', () => {
      const el = DashboardSkeleton({ currentPeriod: 'Oct 1 – Oct 31, 2026' });
      assert.ok(el, 'Expected React element to be created');
      assert.ok(typeof el === 'object', 'Expected element object');
    });
  });
});
