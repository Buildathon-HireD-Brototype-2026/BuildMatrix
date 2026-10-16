import { IsString, IsNotEmpty, IsEmail, IsOptional, IsNumber, Min, Max, IsIn } from 'class-validator';
import { CompanyStatus } from '../model/companies.model';

export class CreateCompanyDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  contact_name?: string;

  @IsEmail({}, { message: 'Must be a valid company email address' })
  @IsNotEmpty({ message: 'Company email address is required' })
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @IsIn(['onboarding', 'under_review', 'verified', 'active', 'inactive', 'suspended'])
  status?: CompanyStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  driver_share_percent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  company_share_percent?: number;
}

export class UpdateCompanyDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  contact_name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @IsIn(['onboarding', 'under_review', 'verified', 'active', 'inactive', 'suspended'])
  status?: CompanyStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  driver_share_percent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  company_share_percent?: number;
}

export class UpdateCompanySplitDto {
  @IsNumber()
  @Min(0)
  @Max(100)
  driver_share_percent: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  company_share_percent: number;
}

export class QueryCompanyDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  search?: string;
}

export class UploadCompanyDocumentDto {
  @IsString()
  @IsNotEmpty({ message: 'Document type is required' })
  document_type: string;

  @IsOptional()
  @IsString()
  expiry_date?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCompanyDocumentStatusDto {
  @IsString()
  @IsIn(['pending', 'verified', 'rejected'], {
    message: 'Verification status must be one of: pending, verified, rejected',
  })
  status: 'pending' | 'verified' | 'rejected';

  @IsOptional()
  @IsString()
  notes?: string;
}

