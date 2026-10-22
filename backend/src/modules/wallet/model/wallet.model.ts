export interface Wallet {
  id: number;
  company_id?: number | null;
  driver_id?: number | null;
  balance: number;
  currency: string;
  status: 'active' | 'frozen' | 'closed';
  created_at: Date;
  updated_at: Date;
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
  transaction_type: 'credit' | 'debit';
  amount: number;
  balance_after?: number | null;
  reference_id?: string | null;
  description?: string;
  created_at: Date;
}

export interface DriverWalletListItem {
  id: number;
  driver_id: number;
  user_id: number;
  name: string;
  phone: string;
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
