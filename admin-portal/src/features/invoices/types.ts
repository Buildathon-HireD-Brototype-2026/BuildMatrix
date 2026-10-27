export type StatementStatus = 
  | 'draft' 
  | 'pending_verification' 
  | 'verified' 
  | 'published' 
  | 'pending_second_verification' 
  | 'sent' 
  | 'rejected';

export interface MonthlyStatement {
  id: number;
  statement_number?: string;
  company_id: number;
  company_name?: string;
  company_email?: string;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number | string;
  total_expenses: number | string;
  net_amount: number | string;
  status: StatementStatus;
  created_by?: number | null;
  creator_name?: string;
  creator_email?: string;
  published_by?: number | null;
  published_at?: string | null;
  publisher_name?: string;
  verification_count?: number;
  created_at: string;
  updated_at: string;
}

export interface StatementTrip {
  id: number;
  trip_number: string;
  order_number?: string;
  pickup_location?: string;
  drop_location?: string;
  vehicle_type?: string;
  status: string;
  trip_amount: number | string;
  statement_trip_amount?: number | string;
  applied_rate?: number;
  driver_share_percent?: number;
  platform_share_percent?: number;
  company_share_percent?: number;
  driver_share_amount?: number | string;
  platform_share_amount?: number | string;
  company_share_amount?: number | string;
  driver_id?: number;
  driver_name?: string;
  expenses?: Array<{
    amount: number;
    category?: string;
    description?: string;
    expense_type?: string;
  }>;
  start_time?: string;
  end_time?: string;
  created_at?: string;
}

export interface StatementVerification {
  id: number;
  statement_id: number;
  verified_by: number;
  verifier_name?: string;
  verifier_email?: string;
  status: 'approved' | 'rejected';
  comments?: string;
  verified_at: string;
}

export interface StatementDetails extends MonthlyStatement {
  company_phone?: string;
  company_address?: string;
  company_driver_share_percent?: number;
  company_platform_share_percent?: number;
  driver_share_percent?: number;
  platform_share_percent?: number;
  total_driver_share?: number | string;
  total_platform_share?: number | string;
  creator?: {
    id: number;
    name: string;
    email: string;
  } | null;
  verifications: StatementVerification[];
  trips: StatementTrip[];
}

export interface VerificationDetailsResponse {
  statement: MonthlyStatement;
  creator: {
    id: number;
    name: string;
    email: string;
  } | null;
  current_status: StatementStatus;
  current_step?: 'creator_signoff' | 'second_admin_verification' | 'rejected_revision' | 'completed';
  is_rejected?: boolean;
  rejection_details?: {
    rejected_by: number;
    verifier_name: string;
    comments: string;
    verified_at: string;
  } | null;
  verifications: StatementVerification[];
  can_verify: boolean;
  restriction_reason?: string;
  is_creator: boolean;
  has_verified: boolean;
}

export interface VerifyStatementDto {
  status: 'approved' | 'rejected';
  comments?: string;
}

export interface ConsolidateStatementDto {
  company_id?: number;
  month?: number;
  year?: number;
}

export type InvoicePaymentStatus =
  | 'pending'
  | 'in_progress'
  | 'payment_submitted'
  | 'paid'
  | 'overdue'
  | 'cancelled';

export interface TaxInvoiceItem {
  id: number;
  invoice_id: number;
  description: string;
  trip_number?: string;
  quantity: number;
  unit_price: number | string;
  tax_rate?: number | string;
  tax_amount?: number | string;
  total_amount: number | string;
}

export interface TaxInvoice {
  id: number;
  invoice_number: string;
  statement_id?: number | null;
  statement_number?: string;
  company_id: number;
  company_name?: string;
  company_email?: string;
  company_phone?: string;
  company_address?: string;
  statement_month?: number;
  statement_year?: number;
  statement_total_trips?: number;
  subtotal_amount: number | string;
  tax_amount: number | string;
  total_amount: number | string;
  payment_status: InvoicePaymentStatus;
  payment_due_date?: string | null;
  payment_reference?: string | null;
  payment_bank_name?: string | null;
  payment_date?: string | null;
  payment_receipt_path?: string | null;
  payment_verified_by?: number | null;
  payment_verified_at?: string | null;
  verified_by_name?: string | null;
  payment_notes?: string | null;
  paid_amount?: number | string | null;
  items?: TaxInvoiceItem[];
  created_at: string;
  updated_at: string;
}

export interface TaxInvoiceMetrics {
  total_invoiced_amount: number;
  total_invoices_count: number;
  pending_verification_count: number;
  paid_count: number;
  pending_count: number;
  overdue_count: number;
}

export interface VerifyPaymentPayload {
  action: 'approve' | 'reject';
  notes?: string;
}
