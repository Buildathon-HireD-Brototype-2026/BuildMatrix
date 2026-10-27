export type WalletStatus = 'active' | 'frozen' | 'closed' | 'suspended';
export type TransactionType = 'credit' | 'debit';

export interface DriverWalletSummary {
  id: number;
  driver_id: number;
  balance: number;
  currency: string;
  status: WalletStatus;
  created_at: string;
  updated_at: string;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_email?: string | null;
  license_number?: string | null;
  total_credits?: number;
  total_debits?: number;
  transactions_count?: number;
}

export interface WalletTransaction {
  id: number;
  wallet_id: number;
  trip_id?: number | null;
  trip_number?: string | null;
  transaction_type: TransactionType;
  amount: number;
  previous_balance?: number | null;
  balance_after?: number | null;
  reference_id?: string | null;
  description?: string | null;
  created_at: string;
  // Audit provenance fields
  is_manual_adjustment?: boolean;
  created_by?: number | null;
  created_by_name?: string | null;
  created_by_email?: string | null;
  adjustment_category?: string | null;
  audit_notes?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
}

export type WalletFilterType = 'all' | 'credit' | 'debit' | 'manual';
export type AdjustmentDirection = 'credit' | 'debit';

export interface AdminAdjustWalletPayload {
  driver_id: number;
  type?: AdjustmentDirection;
  amount: number;
  category: string;
  reason: string;
  trip_id?: number;
  reference_id?: string;
}

export type AdminCreditWalletPayload = AdminAdjustWalletPayload;

export interface WalletAccount {
  id: string;
  userId?: string;
  companyId?: string;
  balance: number;
  currency: string;
  status: 'ACTIVE' | 'FROZEN' | 'SUSPENDED';
  updatedAt: string;
}

export interface DriverWalletListItem {
  id: number;
  driver_id: number;
  user_id?: number;
  name: string;
  phone?: string | null;
  email?: string | null;
  license_number?: string | null;
  status: string;
  wallet_id?: number | null;
  balance: number;
  currency: string;
  total_credits: number;
  total_debits: number;
  transactions_count: number;
}

export const CREDIT_ADJUSTMENT_CATEGORIES = [
  { id: 'Bonus & Incentive', label: 'Bonus & Incentive', icon: 'military_tech', desc: 'Driver performance awards and milestone bonuses' },
  { id: 'Toll / Fuel Reimbursement', label: 'Toll / Fuel Reimbursement', icon: 'local_gas_station', desc: 'Reimbursing driver out-of-pocket highway transit expenses' },
  { id: 'Trip Fare Adjustment', label: 'Trip Fare Adjustment', icon: 'payments', desc: 'Correction for overtime, detention fees, or route rerouting' },
  { id: 'Platform Settlement Correction', label: 'Platform Settlement Correction', icon: 'tune', desc: 'Accounting reconciliation or system margin error compensation' },
  { id: 'Goodwill Credit / Tip', label: 'Goodwill Credit / Tip', icon: 'volunteer_activism', desc: 'Customer direct tip or goodwill platform credit' },
] as const;

export const DEBIT_ADJUSTMENT_CATEGORIES = [
  { id: 'Penalty / Disciplinary Fine', label: 'Penalty / Disciplinary Fine', icon: 'gavel', desc: 'SLA violation, repeated unexcused trip cancellation, or damage deduction' },
  { id: 'Advance Fuel Recovery', label: 'Advance Fuel Recovery', icon: 'local_gas_station', desc: 'Reclaiming prepaid company fuel allowance or advance cash payout' },
  { id: 'Overpayment Reversal / Correction', label: 'Overpayment Reversal / Correction', icon: 'history', desc: 'Clawback of duplicate payout disbursement or miscalculated fare share' },
  { id: 'Damage / Toll Liability Deduction', label: 'Damage / Toll Liability Deduction', icon: 'receipt_long', desc: 'Recovery of vehicle damage or unpaid toll penalties' },
  { id: 'Platform Settlement Deduction', label: 'Platform Settlement Deduction', icon: 'tune', desc: 'Negative ledger balancing or commission correction' },
  { id: 'Equipment / Uniform Deposit', label: 'Equipment / Uniform Deposit', icon: 'inventory_2', desc: 'Deposit withholding for fleet hardware, GPS unit, or driver uniform' },
] as const;

export const ADJUSTMENT_CATEGORIES = CREDIT_ADJUSTMENT_CATEGORIES;
