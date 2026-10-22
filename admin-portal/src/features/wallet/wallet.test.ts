import { describe, it } from 'node:test';
import assert from 'node:assert';
import { DriverWalletSummary, WalletTransaction, WalletFilterType } from './types';
import { WalletApi } from './services/walletApi';

describe('Admin Driver Wallet & Payout History Unit Tests (ADM-304)', () => {
  const mockWalletRaw = {
    id: 4,
    driver_id: 4,
    balance: '1200.00',
    currency: 'INR',
    status: 'active',
    created_at: '2026-10-19T08:24:17.114Z',
    updated_at: '2026-10-19T08:25:13.307Z',
    driver_name: 'Sidharth T',
    driver_phone: '8848096746',
    license_number: 'KSGG35727VSGHEV',
    total_credits: 1500,
    total_debits: 300,
    transactions_count: 2,
  };

  const mockTransactionsRaw = [
    {
      id: 1,
      wallet_id: 4,
      trip_id: 2,
      trip_number: 'TRP-185C19',
      transaction_type: 'credit',
      amount: '1500.00',
      balance_after: '1500.00',
      reference_id: null,
      description: 'Trip earnings for #TRP-185C19 (30.00% driver share)',
      created_at: '2026-10-19T08:25:13.307Z',
    },
    {
      id: 2,
      wallet_id: 4,
      trip_id: null,
      trip_number: null,
      transaction_type: 'debit',
      amount: '300.00',
      balance_after: '1200.00',
      reference_id: 'PAYOUT-889',
      description: 'Weekly automated bank payout disbursement',
      created_at: '2026-10-20T10:00:00.000Z',
    },
  ];

  describe('Wallet Calculation & Ledger Accounting', () => {
    it('verifies that total credits and total debits accurately reconcile with wallet balance', () => {
      const credits = mockTransactionsRaw
        .filter((t) => t.transaction_type === 'credit')
        .reduce((sum, t) => sum + Number(t.amount), 0);
      const debits = mockTransactionsRaw
        .filter((t) => t.transaction_type === 'debit')
        .reduce((sum, t) => sum + Number(t.amount), 0);

      assert.strictEqual(credits, 1500);
      assert.strictEqual(debits, 300);
      assert.strictEqual(credits - debits, 1200);
    });

    it('correctly filters transactions by credit and debit types', () => {
      const filterByType = (txs: typeof mockTransactionsRaw, filter: WalletFilterType) => {
        if (filter === 'all') return txs;
        return txs.filter((t) => t.transaction_type === filter);
      };

      const all = filterByType(mockTransactionsRaw, 'all');
      const creditsOnly = filterByType(mockTransactionsRaw, 'credit');
      const debitsOnly = filterByType(mockTransactionsRaw, 'debit');

      assert.strictEqual(all.length, 2);
      assert.strictEqual(creditsOnly.length, 1);
      assert.strictEqual(creditsOnly[0].trip_number, 'TRP-185C19');
      assert.strictEqual(debitsOnly.length, 1);
      assert.strictEqual(debitsOnly[0].reference_id, 'PAYOUT-889');
    });
  });

  describe('WalletApi Data Normalization & Resilience', () => {
    const api = new WalletApi();

    it('normalizes string balances and raw fields to numeric precision', () => {
      const normalized = (api as any).normalizeWallet(mockWalletRaw, 4);

      assert.strictEqual(normalized.id, 4);
      assert.strictEqual(normalized.driver_id, 4);
      assert.strictEqual(normalized.balance, 1200);
      assert.strictEqual(normalized.currency, 'INR');
      assert.strictEqual(normalized.status, 'active');
      assert.strictEqual(normalized.driver_name, 'Sidharth T');
      assert.strictEqual(normalized.total_credits, 1500);
      assert.strictEqual(normalized.total_debits, 300);
    });

    it('normalizes transaction records and formats trip reference codes properly', () => {
      const normalizedTx = (api as any).normalizeTransaction(mockTransactionsRaw[0]);

      assert.strictEqual(normalizedTx.id, 1);
      assert.strictEqual(normalizedTx.wallet_id, 4);
      assert.strictEqual(normalizedTx.transaction_type, 'credit');
      assert.strictEqual(normalizedTx.amount, 1500);
      assert.strictEqual(normalizedTx.balance_after, 1500);
      assert.strictEqual(normalizedTx.trip_number, 'TRP-185C19');
    });

    it('handles debit transactions with custom reference IDs without linked trips', () => {
      const normalizedDebit = (api as any).normalizeTransaction(mockTransactionsRaw[1]);

      assert.strictEqual(normalizedDebit.id, 2);
      assert.strictEqual(normalizedDebit.transaction_type, 'debit');
      assert.strictEqual(normalizedDebit.amount, 300);
      assert.strictEqual(normalizedDebit.balance_after, 1200);
      assert.strictEqual(normalizedDebit.reference_id, 'PAYOUT-889');
      assert.strictEqual(normalizedDebit.trip_id, null);
    });

    it('normalizes driver wallet list item with aggregated balances and contact information', () => {
      const rawDriver = {
        id: '4',
        driver_id: '4',
        user_id: '1',
        name: 'Sidharth T',
        phone: '8848096746',
        email: 'sidhartht900@gmail.com',
        license_number: 'KSGG35727VSGHEV',
        status: 'active',
        wallet_id: '4',
        balance: '1500.50',
        currency: 'INR',
        total_credits: '2000.00',
        total_debits: '499.50',
        transactions_count: '5',
      };

      const normalized = api.normalizeDriverWalletItem(rawDriver);

      assert.strictEqual(normalized.id, 4);
      assert.strictEqual(normalized.name, 'Sidharth T');
      assert.strictEqual(normalized.balance, 1500.5);
      assert.strictEqual(normalized.total_credits, 2000);
      assert.strictEqual(normalized.total_debits, 499.5);
      assert.strictEqual(normalized.transactions_count, 5);
      assert.strictEqual(normalized.status, 'active');
    });
  });

  describe('Fleet Drivers Directory Table Search & Filter Logic', () => {
    const fleetDrivers = [
      {
        id: 4,
        driver_id: 4,
        name: 'Sidharth T',
        phone: '8848096746',
        email: 'sidhartht900@gmail.com',
        license_number: 'KSGG35727VSGHEV',
        status: 'active',
        balance: 1500,
        currency: 'INR',
        total_credits: 2000,
        total_debits: 500,
        transactions_count: 3,
      },
      {
        id: 7,
        driver_id: 7,
        name: 'Rohith V',
        phone: '9876543210',
        email: 'rohith@gmail.com',
        license_number: 'KL-13-2022-0098',
        status: 'blocked',
        balance: 3200,
        currency: 'INR',
        total_credits: 4000,
        total_debits: 800,
        transactions_count: 5,
      },
    ];

    it('filters drivers by search query across name, phone, license, or ID', () => {
      const search = (q: string) =>
        fleetDrivers.filter((d) => {
          const lower = q.toLowerCase();
          return (
            d.name.toLowerCase().includes(lower) ||
            String(d.id) === q ||
            d.phone.includes(lower) ||
            d.license_number.toLowerCase().includes(lower)
          );
        });

      assert.strictEqual(search('Sidharth').length, 1);
      assert.strictEqual(search('9876543210').length, 1);
      assert.strictEqual(search('8848096746').length, 1);
      assert.strictEqual(search('KL-13').length, 1);
      assert.strictEqual(search('KSGG').length, 1);
      assert.strictEqual(search('nonexistent').length, 0);
    });

    it('filters drivers by status categories', () => {
      const activeOnly = fleetDrivers.filter((d) => d.status === 'active');
      const blockedOnly = fleetDrivers.filter((d) => d.status === 'blocked' || d.status === 'suspended');

      assert.strictEqual(activeOnly.length, 1);
      assert.strictEqual(activeOnly[0].id, 4);
      assert.strictEqual(blockedOnly.length, 1);
      assert.strictEqual(blockedOnly[0].id, 7);
    });

    it('computes fleet-wide wallet balance, credits, and debits', () => {
      const totalBalance = fleetDrivers.reduce((acc, d) => acc + d.balance, 0);
      const totalCredits = fleetDrivers.reduce((acc, d) => acc + d.total_credits, 0);
      const totalDebits = fleetDrivers.reduce((acc, d) => acc + d.total_debits, 0);

      assert.strictEqual(totalBalance, 4700);
      assert.strictEqual(totalCredits, 6000);
      assert.strictEqual(totalDebits, 1300);
    });
  });
});
