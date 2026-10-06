export interface MonthlyStatement {
  id: number;
  company_id: number;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number;
  total_expenses: number;
  net_amount: number;
  status: 'draft' | 'pending_second_verification' | 'verified' | 'sent';
  created_at: Date;
  updated_at: Date;
}

export interface StatementVerification {
  id: number;
  statement_id: number;
  verified_by: number;
  status: 'approved' | 'rejected';
  comments?: string;
  verified_at: Date;
}

export interface Statement {
  id: number;
  company_id: number;
  wallet_id: number;
  start_date: Date | string;
  end_date: Date | string;
  opening_balance: number;
  total_credits: number;
  total_debits: number;
  closing_balance: number;
  generated_at: Date;
}

export interface Invoice {
  id: number;
  company_id: number;
  invoice_number: string;
  customer_id?: number | null;
  issue_date: Date | string;
  due_date: Date | string;
  subtotal: number;
  tax_amount: number;
  discount: number;
  total_amount: number;
  payment_status: 'unpaid' | 'partial' | 'paid' | 'overdue';
  created_at: Date;
  updated_at: Date;
  items?: InvoiceItem[];
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  created_at: Date;
}
