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
  balance_after?: number | null;
  reference_id?: string | null;
  description?: string | null;
  created_at: string;
}

export type WalletFilterType = 'all' | 'credit' | 'debit';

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
