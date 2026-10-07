export type CompanyStatus = 'active' | 'inactive';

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
  driver_share_percent?: number;
  company_share_percent?: number;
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
