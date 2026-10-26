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
