export interface TripExpense {
  id: number;
  trip_id: number;
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';
  amount: number;
  description?: string;
  receipt_url?: string;
  created_at: Date;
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
