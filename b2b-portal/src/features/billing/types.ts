export type StatementStatus =
  | 'draft'
  | 'pending_verification'
  | 'verified'
  | 'published'
  | 'pending_second_verification'
  | 'sent';

export interface MonthlyStatement {
  id: number;
  statement_number?: string;
  company_id: number;
  company_name?: string;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number | string;
  total_expenses: number | string;
  net_amount: number | string;
  total_driver_share?: number | string;
  total_platform_share?: number | string;
  status: StatementStatus;
  published_by?: number;
  published_at?: string;
  publisher_name?: string;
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
  applied_rate?: number;
  driver_share_percent?: number;
  platform_share_percent?: number;
  driver_share_amount?: number | string;
  platform_share_amount?: number | string;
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
  driver_share_percent?: number;
  platform_share_percent?: number;
  total_driver_share?: number | string;
  total_platform_share?: number | string;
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

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  description: string;
  quantity: number | string;
  unit_price: number | string;
  amount: number | string;
  created_at?: string;
}

export interface CompanyInvoice {
  id: number;
  company_id: number;
  statement_id?: number | null;
  statement_number?: string;
  invoice_number: string;
  customer_id?: number | null;
  issue_date: string;
  due_date: string;
  subtotal: number | string;
  tax_amount: number | string;
  discount: number | string;
  total_amount: number | string;
  payment_status: 'unpaid' | 'pending' | 'payment_submitted' | 'in_progress' | 'partial' | 'paid' | 'overdue';
  payment_reference?: string | null;
  payment_method?: string | null;
  bank_name?: string | null;
  payment_date?: string | null;
  paid_amount?: number | string | null;
  payment_receipt_url?: string | null;
  payment_receipt_name?: string | null;
  payment_notes?: string | null;
  payment_submitted_at?: string | null;
  payment_verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyInvoiceDetails extends CompanyInvoice {
  items: InvoiceItem[];
  statement?: {
    id: number;
    statement_number?: string;
    month: number;
    year: number;
    status: string;
    net_amount: number | string;
    total_trips: number;
  } | null;
  company?: {
    id?: number;
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
}

export interface SubmitPaymentProofPayload {
  utr_number: string;
  payment_date: string;
  bank_name: string;
  payment_method: 'NEFT' | 'RTGS' | 'IMPS' | 'Net Banking' | 'Cheque';
  paid_amount?: number | string;
  payment_notes?: string;
  receipt?: File | null;
}
