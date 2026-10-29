export interface TripExpense {
  id: number;
  trip_id: number;
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';
  amount: number;
  description?: string;
  receipt_url?: string;
  status: 'pending' | 'reimbursed';
  reimbursed_at?: Date | string | null;
  reimbursed_by?: number | null;
  wallet_transaction_id?: number | null;
  created_at: Date;

  // Joined metadata
  trip_number?: string;
  order_id?: number;
  order_number?: string;
  company_id?: number;
  company_name?: string;
  company_phone?: string;
  company_email?: string;
  company_address?: string;
  driver_id?: number;
  driver_name?: string;
  driver_phone?: string;
  driver_license_number?: string;
  driver_address?: string;
  pickup_location?: string;
  drop_location?: string;
  vehicle_type?: string;
  scheduled_at?: string | Date;
  trip_status?: string;
}

export interface Expense {
  id: number;
  company_id: number;
  category: string;
  amount: number;
  description?: string;
  expense_date: Date | string;
  payment_method: string;
  created_by?: number | null;
  created_at: Date;
  updated_at: Date;
}
