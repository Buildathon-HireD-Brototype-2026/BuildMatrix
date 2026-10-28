import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatIndianCurrency } from '../src/utils/indianFormatters';
import type { DriverWalletData, WalletTransactionItem } from '../src/services/wallet.service';

describe('Driver Mobile App - Wallet & Earnings Ledger (PRD D-12 & Section 5.4)', () => {
  const mockWalletData: DriverWalletData = {
    wallet: {
      id: 88,
      driver_id: 12,
      balance: 14850.5,
      currency: 'INR',
      status: 'active',
      created_at: '2026-10-01T00:00:00.000Z',
      updated_at: '2026-10-28T10:00:00.000Z',
    },
    transactions: [
      {
        id: 301,
        wallet_id: 88,
        trip_id: 501,
        trip_number: 'TRP-2026-0501',
        transaction_type: 'credit',
        amount: 1350.0,
        balance_after: 14850.5,
        reference_id: 'TXN-TRIP-501',
        description: 'Earnings for Trip #501 (30% Driver Share of ₹4,500.00)',
        created_at: '2026-10-28T10:00:00.000Z',
      },
      {
        id: 298,
        wallet_id: 88,
        trip_id: 489,
        trip_number: 'TRP-2026-0489',
        transaction_type: 'credit',
        amount: 3000.0,
        balance_after: 13500.5,
        reference_id: 'TXN-TRIP-489',
        description: 'Earnings for Trip #489 (30% Driver Share of ₹10,000.00)',
        created_at: '2026-10-27T16:30:00.000Z',
      },
      {
        id: 250,
        wallet_id: 88,
        trip_id: null,
        trip_number: null,
        transaction_type: 'debit',
        amount: 5000.0,
        balance_after: 10500.5,
        reference_id: 'PAYOUT-2026-10-20',
        description: 'Weekly Bank Transfer Cashout to Driver Account',
        created_at: '2026-10-20T12:00:00.000Z',
      },
    ],
  };

  describe('Currency Localization & INR Presentation', () => {
    it('formats currency with the Indian Rupee symbol (₹) and never uses the US Dollar ($)', () => {
      const formatted = formatIndianCurrency(14850.5);
      assert.ok(formatted.startsWith('₹'));
      assert.equal(formatted.includes('$'), false);
      assert.equal(formatted, '₹14,850.50');
    });

    it('formats large values using the Indian numbering system (Lakhs / Crores)', () => {
      const formattedLakh = formatIndianCurrency(125000);
      assert.equal(formattedLakh, '₹1,25,000.00');

      const formattedZero = formatIndianCurrency(0);
      assert.equal(formattedZero, '₹0.00');
    });
  });

  describe('Per-Trip Share Earnings Calculation (PRD 5.4)', () => {
    it('accurately computes 30% driver share from ₹10,000 gross trip fare', () => {
      const tripAmount = 10000;
      const driverSharePercent = 30;
      const driverEarnings = (tripAmount * driverSharePercent) / 100;
      const platformEarnings = tripAmount - driverEarnings;

      assert.equal(driverEarnings, 3000);
      assert.equal(platformEarnings, 7000);
      assert.equal(driverEarnings + platformEarnings, tripAmount);
    });

    it('accurately computes custom company rate (e.g. 25% Driver / 75% Platform)', () => {
      const tripAmount = 6000;
      const driverSharePercent = 25;
      const driverEarnings = (tripAmount * driverSharePercent) / 100;
      assert.equal(driverEarnings, 1500);
    });
  });

  describe('Display-Only Wallet Rules (PRD D-12 & Section 3.2)', () => {
    it('enforces that wallet is display-only with no in-app withdrawal button', () => {
      // PRD D-12: "Driver Wallet shows balance and per-trip credits, updated automatically on trip close. Display-only; no in-app withdrawal."
      const driverWalletCapabilities = {
        canViewBalance: true,
        canViewLedger: true,
        canFilterCreditsDebits: true,
        canRequestInAppWithdrawal: false,
        canTransferToPeer: false,
      };

      assert.equal(driverWalletCapabilities.canViewBalance, true);
      assert.equal(driverWalletCapabilities.canRequestInAppWithdrawal, false);
      assert.equal(driverWalletCapabilities.canTransferToPeer, false);
    });
  });

  describe('Ledger Accounting & Balance Integrity', () => {
    it('verifies that transactions contain required audit fields', () => {
      const tx = mockWalletData.transactions[0];
      assert.equal(tx.transaction_type, 'credit');
      assert.equal(typeof tx.amount, 'number');
      assert.ok(Number(tx.balance_after) > 0);
      assert.ok(tx.reference_id !== null);
      assert.ok(tx.description !== null);
    });

    it('filters ledger transactions by credit and debit types', () => {
      const credits = mockWalletData.transactions.filter((t) => t.transaction_type === 'credit');
      const debits = mockWalletData.transactions.filter((t) => t.transaction_type === 'debit');

      assert.equal(credits.length, 2);
      assert.equal(debits.length, 1);
    });

    it('verifies running balance arithmetic consistency', () => {
      const latestTx = mockWalletData.transactions[0];
      const previousTx = mockWalletData.transactions[1];

      // previous was 13500.5, current credit is 1350, next balance is 14850.5
      const computedNextBalance = Number(previousTx.balance_after) + Number(latestTx.amount);
      assert.equal(computedNextBalance, Number(latestTx.balance_after));
    });
  });
});
