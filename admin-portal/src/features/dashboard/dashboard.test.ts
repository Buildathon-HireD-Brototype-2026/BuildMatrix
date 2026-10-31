import { describe, it } from 'node:test';
import assert from 'node:assert';
import { dashboardApi, formatAuditDiff, convertAuditLogEntryToEvent } from './services/dashboardApi';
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

    it('formats DRIVER_ASSIGNED, DRIVER_REASSIGNED, and WALLET_TRIP_PAYOUT with human-readable driver names instead of anonymous IDs', async () => {
      const originalGet = apiClient.get;
      apiClient.get = (async (endpoint: string) => {
        if (endpoint === '/admin/audit-logs') {
          return {
            success: true,
            data: [
              {
                id: 30,
                user_id: 1,
                user_name: 'Admin Verifier 1',
                action: 'DRIVER_ASSIGNED',
                entity_type: 'trip',
                entity_id: 101,
                previous_value: { driver_id: null },
                new_value: { driver_id: 4, driver_name: 'Kiran Kumar' },
                metadata: { trip_number: 'TRP-VUPD5Y', driver_id: 4, driver_name: 'Kiran Kumar' },
                created_at: new Date().toISOString(),
              },
              {
                id: 31,
                user_id: 1,
                user_name: 'Admin Verifier 1',
                action: 'DRIVER_REASSIGNED',
                entity_type: 'trip',
                entity_id: 101,
                previous_value: { driver_id: 4, driver_name: 'Kiran Kumar' },
                new_value: { driver_id: 12, driver_name: 'Rahul Sharma' },
                metadata: {
                  trip_number: 'TRP-VUPD5Y',
                  previous_driver_id: 4,
                  previous_driver_name: 'Kiran Kumar',
                  driver_id: 12,
                  driver_name: 'Rahul Sharma',
                },
                created_at: new Date().toISOString(),
              },
              {
                id: 32,
                user_id: 1,
                action: 'WALLET_TRIP_PAYOUT',
                entity_type: 'wallet',
                entity_id: 11,
                previous_value: null,
                new_value: { amount: 450, rate: 30, driver_id: 11, driver_name: 'Kiran Kumar' },
                metadata: { trip_number: 'TRP-S3NG95', driver_id: 11, driver_name: 'Kiran Kumar' },
                created_at: new Date().toISOString(),
              },
            ],
          };
        }
        return { data: [] };
      }) as any;

      try {
        const auditLogs = await dashboardApi.getAuditLogs();
        const assignEvent = auditLogs.events.find((e) => e.title === 'Driver Assigned to Trip');
        assert.ok(assignEvent);
        assert.match(assignEvent.fullDescription, /Admin Verifier 1 assigned Kiran Kumar \(Driver #4\) to TRP-VUPD5Y/);

        const diffAssign = formatAuditDiff(assignEvent.previousValue, assignEvent.newValue);
        assert.ok(diffAssign);
        assert.strictEqual(diffAssign.prevText, 'Unassigned');
        assert.strictEqual(diffAssign.nextText, 'Kiran Kumar (Driver #4)');

        const reassignEvent = auditLogs.events.find((e) => e.title === 'Driver Reassigned');
        assert.ok(reassignEvent);
        assert.match(reassignEvent.fullDescription, /from Kiran Kumar \(Driver #4\) to Rahul Sharma \(Driver #12\)/);

        const payoutEvent = auditLogs.events.find((e) => e.title === 'Trip Earnings Credited');
        assert.ok(payoutEvent);
        assert.match(payoutEvent.fullDescription, /credited to Kiran Kumar \(Driver #11\) for TRP-S3NG95/);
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
  describe('Audit Log Pair-Aware Diff Formatting & Deduplication (Issue #107)', () => {
    describe('formatAuditDiff Pair-Aware Comparisons', () => {
      it('formats wallet balance diff in Indian currency and suppresses identical balances', () => {
        const diff = formatAuditDiff({ balance: 2750 }, { balance: 3300 });
        assert.ok(diff);
        assert.strictEqual(diff.prevText, '₹2,750');
        assert.strictEqual(diff.nextText, '₹3,300');

        // Suppresses identical balance diff (e.g. ₹0 -> ₹0)
        const zeroDiff = formatAuditDiff({ balance: 0 }, { balance: 0 });
        assert.strictEqual(zeroDiff, null);

        const unchangedDiff = formatAuditDiff({ balance: 5000 }, { balance: 5000 });
        assert.strictEqual(unchangedDiff, null);
      });

      it('prevents mismatched status vs driver_id diff (fixes "pending => Driver #4" glitch)', () => {
        // Historical issue: previous value had status 'pending', new value had status 'reimbursed' and driver_id: 4
        // Must symmetrically compare status, NOT driver_id
        const diff = formatAuditDiff(
          { status: 'pending' },
          { status: 'reimbursed', driver_id: 4 }
        );
        assert.ok(diff);
        assert.strictEqual(diff.prevText, 'PENDING');
        assert.strictEqual(diff.nextText, 'REIMBURSED');
      });

      it('formats driver reassignments cleanly without raw JSON', () => {
        const diff = formatAuditDiff({ driver_id: 11 }, { driver_id: 4 });
        assert.ok(diff);
        assert.strictEqual(diff.prevText, 'Driver #11');
        assert.strictEqual(diff.nextText, 'Driver #4');

        const assignDiff = formatAuditDiff({ driver_id: null }, { driver_id: 4 });
        assert.ok(assignDiff);
        assert.strictEqual(assignDiff.prevText, 'Unassigned');
        assert.strictEqual(assignDiff.nextText, 'Driver #4');
      });

      it('formats system configuration toggles cleanly (e.g. Enabled / Disabled)', () => {
        const diff = formatAuditDiff(
          { driver_signup_otp_verification_enabled: 'true' },
          { driver_signup_otp_verification_enabled: 'false' }
        );
        assert.ok(diff);
        assert.strictEqual(diff.prevText, 'Enabled (true)');
        assert.strictEqual(diff.nextText, 'Disabled (false)');
      });

      it('formats trip fares and commission splits properly', () => {
        const fareDiff = formatAuditDiff({ trip_amount: 4500 }, { trip_amount: 5200 });
        assert.ok(fareDiff);
        assert.strictEqual(fareDiff.prevText, '₹4,500');
        assert.strictEqual(fareDiff.nextText, '₹5,200');

        const splitDiff = formatAuditDiff(
          { driver_share_percent: 75, platform_share_percent: 25 },
          { driver_share_percent: 80, platform_share_percent: 20 }
        );
        assert.ok(splitDiff);
        assert.strictEqual(splitDiff.prevText, 'Driver: 75% | Platform: 25%');
        assert.strictEqual(splitDiff.nextText, 'Driver: 80% | Platform: 20%');
      });
    });

    describe('Audit Log Event Conversion & Deduplication', () => {
      it('converts EXPENSE_REIMBURSED_TO_WALLET without (Balance: ₹0 -> ₹0) in description', () => {
        // Without balance diff
        const eventNoBal = convertAuditLogEntryToEvent({
          id: 901,
          action: 'EXPENSE_REIMBURSED_TO_WALLET',
          entity_type: 'trip_expense',
          entity_id: 12,
          metadata: {
            expense_id: 12,
            expense_type: 'fuel',
            trip_number: 'TRP-101',
            amount: 550,
            driver_name: 'Rohit Sharma',
            driver_id: 4,
          },
        });

        assert.strictEqual(eventNoBal.title, 'Route Expense Reimbursed');
        assert.ok(!eventNoBal.description.includes('(Balance: ₹0'));
        assert.ok(!eventNoBal.fullDescription?.includes('(Balance: ₹0 → ₹0)'));

        // With valid balance diff
        const eventWithBal = convertAuditLogEntryToEvent({
          id: 902,
          action: 'EXPENSE_REIMBURSED_TO_WALLET',
          entity_type: 'wallet',
          entity_id: 4,
          previous_value: { balance: 2750 },
          new_value: { balance: 3300, amount: 550 },
          metadata: {
            expense_id: 12,
            expense_type: 'fuel',
            trip_number: 'TRP-101',
            amount: 550,
            driver_name: 'Rohit Sharma',
            driver_id: 4,
          },
        });

        assert.ok(eventWithBal.fullDescription?.includes('(Balance: ₹2,750 → ₹3,300)'));
      });

      it('deduplicates duplicate reimbursement audit entries from past database records', async () => {
        const originalGet = apiClient.get;
        apiClient.get = (async (endpoint: string) => {
          if (endpoint === '/admin/audit-logs') {
            return {
              success: true,
              data: [
                // Entry 1: Old trip_expense log (status diff, no balance)
                {
                  id: 991,
                  action: 'EXPENSE_REIMBURSED_TO_WALLET',
                  entity_type: 'trip_expense',
                  entity_id: 44,
                  previous_value: { status: 'pending' },
                  new_value: { status: 'reimbursed', driver_id: 4 },
                  metadata: {
                    reference_id: 'EXP-REIMB-EXP-44-1772186851',
                    expense_id: 44,
                    amount: 600,
                    driver_id: 4,
                  },
                  created_at: new Date(Date.now() - 1000).toISOString(),
                },
                // Entry 2: Authoritative wallet log (balance diff)
                {
                  id: 992,
                  action: 'EXPENSE_REIMBURSED_TO_WALLET',
                  entity_type: 'wallet',
                  entity_id: 4,
                  previous_value: { balance: 1400 },
                  new_value: { balance: 2000 },
                  metadata: {
                    reference_id: 'EXP-REIMB-EXP-44-1772186851',
                    expense_id: 44,
                    amount: 600,
                    driver_id: 4,
                  },
                  created_at: new Date(Date.now() - 900).toISOString(),
                },
              ],
            };
          }
          return { data: [] };
        }) as any;

        try {
          const res = await dashboardApi.getAuditLogs();
          // Must only have 1 event, not 2
          assert.strictEqual(res.events.length, 1);
          assert.strictEqual(res.walletCount, 1);
          // And the remaining one must be the authoritative wallet event with balance
          const event = res.events[0];
          assert.strictEqual(event.referenceNumber, 'EXP-REIMB-EXP-44-1772186851');
          assert.deepStrictEqual(event.newValue, { balance: 2000 });
        } finally {
          apiClient.get = originalGet;
        }
      });
    });
  });
});
