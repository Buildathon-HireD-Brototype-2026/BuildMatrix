import { StatementStatus } from '../types/invoices.types';

export interface MonthlyStatement {
  id: number;
  statement_number?: string;
  company_id: number;
  company_name?: string;
  company_email?: string;
  company_contact_name?: string;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number;
  total_expenses: number;
  net_amount: number;
  total_driver_share?: number;
  total_platform_share?: number;
  status: StatementStatus;
  created_by?: number | null;
  creator_name?: string;
  creator_email?: string;
  published_by?: number | null;
  published_at?: Date | string | null;
  publisher_name?: string;
  verification_count?: number;
  created_at: Date;
  updated_at: Date;
}

export interface StatementVerification {
  id: number;
  statement_id: number;
  verified_by: number;
  verifier_name?: string;
  verifier_email?: string;
  status: 'approved' | 'rejected';
  comments?: string;
  verified_at: Date;
}

export interface StatementTrip {
  id: number;
  statement_trip_amount: number;
  trip_number: string;
  status: string;
  trip_amount: number;
  applied_rate?: number;
  expenses?: any;
  start_time?: Date | string;
  end_time?: Date | string;
  created_at?: Date | string;
  driver_id?: number;
  driver_name?: string;
  driver_share_percent?: number;
  company_share_percent?: number;
  platform_share_percent?: number;
  driver_share_amount?: number;
  company_share_amount?: number;
  platform_share_amount?: number;
  order_number?: string;
  pickup_location?: string;
  drop_location?: string;
  vehicle_type?: string;
}

export interface StatementDetails extends MonthlyStatement {
  company_phone?: string;
  company_address?: string;
  company_driver_share_percent?: number;
  company_platform_share_percent?: number;
  total_driver_share?: number;
  total_platform_share?: number;
  creator?: {
    id: number;
    name: string;
    email: string;
  };
  verifications: StatementVerification[];
  trips: StatementTrip[];
  invoice?: Invoice | null;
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
  statement_id?: number | null;
  statement_number?: string;
  invoice_number: string;
  customer_id?: number | null;
  issue_date: Date | string;
  due_date: Date | string;
  subtotal: number;
  tax_amount: number;
  discount: number;
  total_amount: number;
  payment_status: 'unpaid' | 'pending' | 'payment_submitted' | 'in_progress' | 'partial' | 'paid' | 'overdue';
  payment_reference?: string | null;
  payment_method?: string | null;
  bank_name?: string | null;
  payment_date?: Date | string | null;
  paid_amount?: number | null;
  payment_receipt_url?: string | null;
  payment_receipt_name?: string | null;
  payment_receipt_path?: string | null;
  payment_notes?: string | null;
  payment_submitted_at?: Date | string | null;
  payment_verified_by?: number | null;
  payment_verified_at?: Date | string | null;
  company_name?: string;
  company_email?: string;
  company_phone?: string;
  company_address?: string;
  company?: {
    id: number;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
  };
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
