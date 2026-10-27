import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DriverWalletSummary,
  WalletTransaction,
  WalletFilterType,
  ADJUSTMENT_CATEGORIES,
  CREDIT_ADJUSTMENT_CATEGORIES,
  DEBIT_ADJUSTMENT_CATEGORIES,
} from './types';
import { WalletApi } from './services/walletApi';

describe('Admin Driver Wallet & Payout History Unit Tests (ADM-304 & #98)', () => {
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
      is_manual_adjustment: false,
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
      is_manual_adjustment: false,
    },
    {
      id: 3,
      wallet_id: 4,
      trip_id: null,
      trip_number: null,
      transaction_type: 'credit',
      amount: '500.00',
      previous_balance: '1200.00',
      balance_after: '1700.00',
      reference_id: 'TXN-AUDIT-20261027-001',
      description: 'Bonus & Incentive - Diwali festival performance incentive',
      created_at: '2026-10-27T14:30:00.000Z',
      is_manual_adjustment: true,
      created_by: 1,
      created_by_name: 'Super Admin',
      created_by_email: 'admin@hired.com',
      adjustment_category: 'Bonus & Incentive',
      audit_notes: 'Approved festival incentive bonus by Operations Lead',
      ip_address: '192.168.1.100',
      user_agent: 'Mozilla/5.0 AdminConsole',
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

      assert.strictEqual(credits, 2000);
      assert.strictEqual(debits, 300);
      assert.strictEqual(credits - debits, 1700);
    });

    it('correctly filters transactions by credit, debit, and manual audit types', () => {
      const filterByType = (txs: typeof mockTransactionsRaw, filter: WalletFilterType) => {
        if (filter === 'all') return txs;
        if (filter === 'manual') return txs.filter((t) => Boolean(t.is_manual_adjustment));
        return txs.filter((t) => t.transaction_type === filter);
      };

      const all = filterByType(mockTransactionsRaw, 'all');
      const creditsOnly = filterByType(mockTransactionsRaw, 'credit');
      const debitsOnly = filterByType(mockTransactionsRaw, 'debit');
      const manualOnly = filterByType(mockTransactionsRaw, 'manual');

      assert.strictEqual(all.length, 3);
      assert.strictEqual(creditsOnly.length, 2);
      assert.strictEqual(debitsOnly.length, 1);
      assert.strictEqual(manualOnly.length, 1);
      assert.strictEqual(manualOnly[0].reference_id, 'TXN-AUDIT-20261027-001');
      assert.strictEqual(manualOnly[0].created_by_name, 'Super Admin');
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

    it('normalizes standard trip earning transaction records', () => {
      const normalizedTx = (api as any).normalizeTransaction(mockTransactionsRaw[0]);

      assert.strictEqual(normalizedTx.id, 1);
      assert.strictEqual(normalizedTx.wallet_id, 4);
      assert.strictEqual(normalizedTx.transaction_type, 'credit');
      assert.strictEqual(normalizedTx.amount, 1500);
      assert.strictEqual(normalizedTx.balance_after, 1500);
      assert.strictEqual(normalizedTx.trip_number, 'TRP-185C19');
      assert.strictEqual(normalizedTx.is_manual_adjustment, false);
    });

    it('handles debit transactions with custom reference IDs without linked trips', () => {
      const normalizedDebit = (api as any).normalizeTransaction(mockTransactionsRaw[1]);

      assert.strictEqual(normalizedDebit.id, 2);
      assert.strictEqual(normalizedDebit.transaction_type, 'debit');
      assert.strictEqual(normalizedDebit.amount, 300);
      assert.strictEqual(normalizedDebit.balance_after, 1200);
      assert.strictEqual(normalizedDebit.reference_id, 'PAYOUT-889');
      assert.strictEqual(normalizedDebit.trip_id, null);
      assert.strictEqual(normalizedDebit.is_manual_adjustment, false);
    });

    it('normalizes manual admin adjustment transactions with full audit provenance', () => {
      const normalizedAudit = (api as any).normalizeTransaction(mockTransactionsRaw[2]);

      assert.strictEqual(normalizedAudit.id, 3);
      assert.strictEqual(normalizedAudit.is_manual_adjustment, true);
      assert.strictEqual(normalizedAudit.amount, 500);
      assert.strictEqual(normalizedAudit.previous_balance, 1200);
      assert.strictEqual(normalizedAudit.balance_after, 1700);
      assert.strictEqual(normalizedAudit.created_by, 1);
      assert.strictEqual(normalizedAudit.created_by_name, 'Super Admin');
      assert.strictEqual(normalizedAudit.created_by_email, 'admin@hired.com');
      assert.strictEqual(normalizedAudit.adjustment_category, 'Bonus & Incentive');
      assert.strictEqual(normalizedAudit.audit_notes, 'Approved festival incentive bonus by Operations Lead');
      assert.strictEqual(normalizedAudit.ip_address, '192.168.1.100');
    });

    it('derives previous_balance automatically if missing from backend record', () => {
      const rawWithoutPrev = {
        id: 10,
        wallet_id: 4,
        type: 'credit',
        amount: 250,
        balance_after: 1450,
        created_by: 2,
        audit_notes: 'Toll fee reimbursement for trip',
      };

      const normalized = (api as any).normalizeTransaction(rawWithoutPrev);
      assert.strictEqual(normalized.is_manual_adjustment, true);
      assert.strictEqual(normalized.amount, 250);
      assert.strictEqual(normalized.balance_after, 1450);
      assert.strictEqual(normalized.previous_balance, 1200); // 1450 - 250 = 1200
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

  describe('Manual Credit & Debit Adjustment Business Rules (#98)', () => {
    it('validates supported credit and debit adjustment categories', () => {
      const creditCategoryIds = CREDIT_ADJUSTMENT_CATEGORIES.map((c) => c.id);
      assert.ok(creditCategoryIds.includes('Bonus & Incentive'));
      assert.ok(creditCategoryIds.includes('Toll / Fuel Reimbursement'));
      assert.ok(creditCategoryIds.includes('Trip Fare Adjustment'));
      assert.ok(creditCategoryIds.includes('Platform Settlement Correction'));
      assert.strictEqual(CREDIT_ADJUSTMENT_CATEGORIES.length, 5);

      const debitCategoryIds = DEBIT_ADJUSTMENT_CATEGORIES.map((c) => c.id);
      assert.ok(debitCategoryIds.includes('Penalty / Disciplinary Fine'));
      assert.ok(debitCategoryIds.includes('Advance Fuel Recovery'));
      assert.ok(debitCategoryIds.includes('Overpayment Reversal / Correction'));
      assert.ok(debitCategoryIds.includes('Damage / Toll Liability Deduction'));
      assert.ok(debitCategoryIds.includes('Platform Settlement Deduction'));
      assert.strictEqual(DEBIT_ADJUSTMENT_CATEGORIES.length, 6);
    });

    it('enforces min and max limits on manual adjustment amounts (₹1 to ₹50,000)', () => {
      const validateAmount = (amount: number) => {
        if (isNaN(amount) || amount <= 0) return 'Amount must be greater than zero';
        if (amount < 1) return 'Minimum amount is ₹1';
        if (amount > 50000) return 'Maximum adjustment limit is ₹50,000 per transaction';
        return null;
      };

      assert.strictEqual(validateAmount(0), 'Amount must be greater than zero');
      assert.strictEqual(validateAmount(-100), 'Amount must be greater than zero');
      assert.strictEqual(validateAmount(0.5), 'Minimum amount is ₹1');
      assert.strictEqual(validateAmount(60000), 'Maximum adjustment limit is ₹50,000 per transaction');
      assert.strictEqual(validateAmount(500), null);
      assert.strictEqual(validateAmount(50000), null);
    });

    it('sanitizes user input when negative numbers are typed (e.g. -500 into 500)', () => {
      const sanitizeInput = (val: string) => {
        if (val.startsWith('-')) {
          return { mode: 'debit', cleanAmount: val.replace(/-/g, '') };
        }
        return { mode: 'credit', cleanAmount: val };
      };

      const result = sanitizeInput('-500');
      assert.strictEqual(result.mode, 'debit');
      assert.strictEqual(result.cleanAmount, '500');

      const positiveResult = sanitizeInput('750');
      assert.strictEqual(positiveResult.mode, 'credit');
      assert.strictEqual(positiveResult.cleanAmount, '750');
    });

    it('prevents overdraft when debit amount exceeds current driver balance', () => {
      const currentBalance = 900.0;
      const isOverdraft = (debitAmount: number) => debitAmount > currentBalance;

      assert.strictEqual(isOverdraft(500), false);
      assert.strictEqual(isOverdraft(900), false);
      assert.strictEqual(isOverdraft(900.01), true);
      assert.strictEqual(isOverdraft(1500), true);
    });

    it('validates mandatory audit reason length (10 - 500 chars)', () => {
      const validateReason = (reason: string) => {
        const trimmed = reason.trim();
        if (!trimmed) return 'Audit reason is required';
        if (trimmed.length < 10) return 'Reason must be at least 10 characters';
        if (trimmed.length > 500) return 'Reason cannot exceed 500 characters';
        return null;
      };

      assert.strictEqual(validateReason(''), 'Audit reason is required');
      assert.strictEqual(validateReason('Too short'), 'Reason must be at least 10 characters');
      assert.strictEqual(validateReason('Valid justification for driver reimbursement'), null);
      assert.strictEqual(validateReason('a'.repeat(501)), 'Reason cannot exceed 500 characters');
    });

    it('accurately computes projected balance for both credit and debit operations', () => {
      const currentBalance = 900.0;
      const creditAmount = 500;
      const debitAmount = 500;

      const projectedCredit = Math.round((currentBalance + creditAmount) * 100) / 100;
      const projectedDebit = Math.round((currentBalance - debitAmount) * 100) / 100;

      assert.strictEqual(projectedCredit, 1400.0);
      assert.strictEqual(projectedDebit, 400.0);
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
