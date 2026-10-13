export interface CompanyProfile {
  id: number;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: string | null;
}

export type ProfileValues = {
  name: string;
  contact_name: string;
  phone: string;
  address: string;
};

export type CompanyLifecycleStatus =
  | 'onboarding'
  | 'under_review'
  | 'verified'
  | 'active'
  | 'inactive'
  | 'suspended';

export type CompanyDocumentType =
  | 'incorporation_certificate'
  | 'tax_id'
  | 'trade_license'
  | 'insurance_policy'
  | 'service_agreement'
  | 'pan_card'
  | 'other';

export type CompanyDocumentStatus = 'pending' | 'verified' | 'rejected';

export interface CompanyDocument {
  id: number;
  company_id: number;
  document_type: string;
  document_url?: string;
  original_filename?: string;
  stored_filename?: string;
  mime_type?: string;
  file_size?: number;
  expiry_date?: string;
  verification_status: CompanyDocumentStatus;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}
