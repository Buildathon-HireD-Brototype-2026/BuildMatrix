export type CompanyStatus =
  | 'onboarding'
  | 'under_review'
  | 'verified'
  | 'active'
  | 'inactive'
  | 'suspended';

export interface Company {
  id: number;
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  status: CompanyStatus;
  driver_share_percent: number;
  company_share_percent: number;
  created_at?: string | Date;
  updated_at?: string | Date;
}

export interface CreateCompanyInput {
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  password?: string;
  driver_share_percent?: number;
  company_share_percent?: number;
  platform_share_percent?: number;
}

export interface UpdateCompanyInput {
  name?: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  status?: CompanyStatus;
  driver_share_percent?: number;
  company_share_percent?: number;
}

export interface UpdateCompanySplitInput {
  driver_share_percent: number;
  company_share_percent: number;
}

export interface CompanyQueryParams {
  status?: CompanyStatus | string;
  search?: string;
}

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
  original_filename?: string;
  mime_type?: string;
  file_size?: number;
  expiry_date?: string | Date;
  verification_status: CompanyDocumentStatus;
  notes?: string;
  created_at?: string | Date;
  updated_at?: string | Date;
}

export interface UploadCompanyDocumentPayload {
  file: File;
  document_type: string;
  expiry_date?: string;
  notes?: string;
}

export interface UpdateCompanyDocumentStatusPayload {
  status: CompanyDocumentStatus;
  notes?: string;
}

