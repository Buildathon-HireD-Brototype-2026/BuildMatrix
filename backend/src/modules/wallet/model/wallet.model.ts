export interface Wallet {
  id: number;
  company_id?: number | null;
  driver_id?: number | null;
  balance: number;
  currency: string;
  status: 'active' | 'frozen' | 'closed';
  created_at: Date;
  updated_at: Date;
}

export interface WalletTransaction {
  id: number;
  wallet_id: number;
  trip_id?: number | null;
  transaction_type: 'credit' | 'debit';
  amount: number;
  balance_after?: number | null;
  reference_id?: string | null;
  description?: string;
  created_at: Date;
}
