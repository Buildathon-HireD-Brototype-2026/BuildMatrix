export type ExpenseType = 'toll' | 'parking' | 'fuel' | 'other';
export type ExpenseStatus = 'pending' | 'reimbursed';

export interface AdminExpense {
  id: number;
  trip_id: number;
  expense_type: ExpenseType;
  amount: number;
  description?: string | null;
  receipt_url?: string | null;
  status?: ExpenseStatus;
  reimbursed_at?: string | null;
  reimbursed_by?: number | null;
  wallet_transaction_id?: number | null;
  created_at: string;
  // Enriched context from associated trip
  trip_number?: string | null;
  order_id?: number | null;
  order_number?: string | null;
  company_id?: number | null;
  company_name?: string | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  driver_id?: number | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_license_number?: string | null;
  driver_address?: string | null;
  pickup_location?: string | null;
  drop_location?: string | null;
  vehicle_type?: string | null;
  scheduled_at?: string | null;
  trip_status?: string | null;
  // Legacy compatibility aliases
  category?: string;
  date?: string;
  receiptUrl?: string;
  tripId?: string | number;
  driverName?: string;
}

export type Expense = AdminExpense;

export interface ExpenseQueryParams {
  category?: 'all' | ExpenseType;
  status?: 'all' | ExpenseStatus;
  search?: string;
}
