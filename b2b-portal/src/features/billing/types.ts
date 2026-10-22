export interface MonthlyStatement {
  id: number;
  company_id: number;
  company_name?: string;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number | string;
  total_expenses: number | string;
  net_amount: number | string;
  status: 'draft' | 'pending_second_verification' | 'verified' | 'sent';
  created_at: string;
  updated_at: string;
}

export interface StatementTrip {
  id: number;
  statement_trip_amount: number | string;
  trip_number: string;
  order_number?: string;
  pickup_location?: string;
  drop_location?: string;
  vehicle_type?: string;
  status: string;
  trip_amount: number | string;
  expenses?: Array<{
    amount: number;
    category?: string;
    expense_type?: string;
    description?: string;
  }>;
  start_time?: string;
  end_time?: string;
}

export interface StatementDetails extends MonthlyStatement {
  company_email?: string;
  company_phone?: string;
  verifications: Array<{
    id: number;
    statement_id: number;
    verified_by: number;
    status: 'approved' | 'rejected';
    comments?: string;
    verified_at: string;
  }>;
  trips: StatementTrip[];
}
