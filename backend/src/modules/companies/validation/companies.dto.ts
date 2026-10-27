import {
  IsString, IsNotEmpty, IsEmail, IsOptional,
  IsNumber, Min, Max, IsIn, IsArray, IsBoolean,
  IsEnum, IsInt, Matches, MaxLength, MinLength,
  ValidateIf,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { CompanyStatus } from "../model/companies.model";
import { LicenseTypeOption } from "../../drivers/model/drivers.model";

// ─── COMPANY DTOs ─────────────────────────────────────────────────────────────

export class CreateCompanyDto {
  @ApiProperty({ description: "Company / enterprise client name", example: "LogiCorp India Pvt Ltd" })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: "Primary contact person name", example: "Ramesh Kumar" })
  @IsOptional()
  @IsString()
  contact_name?: string;

  @ApiProperty({ description: "Company email address (unique)", example: "admin@logicorp.in" })
  @IsEmail({}, { message: "Must be a valid company email address" })
  @IsNotEmpty({ message: "Company email address is required" })
  email: string;

  @ApiPropertyOptional({
    description: "Initial login password for company portal account (minimum 8 characters)",
    example: "SecurePartner123!",
  })
  @IsOptional()
  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters long" })
  @MaxLength(100, { message: "Password must be 100 characters or fewer" })
  password?: string;

  @ApiPropertyOptional({ description: "Contact phone number", example: "9876543210" })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: "Registered office address", example: "Infopark Phase 2, Kochi - 682042" })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: "Company onboarding status",
    enum: ["onboarding", "under_review", "verified", "active", "inactive", "suspended"],
    example: "onboarding",
  })
  @IsOptional()
  @IsString()
  @IsIn(["onboarding", "under_review", "verified", "active", "inactive", "suspended"])
  status?: CompanyStatus;

  @ApiProperty({
    description: "Driver revenue share percentage (0-100). Must sum to 100 with platform_share_percent.",
    example: 30,
    minimum: 0,
    maximum: 100,
  })
  @IsNotEmpty({ message: "driver_share_percent is mandatory when adding a company." })
  @IsNumber()
  @Min(0)
  @Max(100)
  driver_share_percent: number;

  @ApiPropertyOptional({
    description: "Platform revenue share percentage (0-100). Must sum to 100 with driver_share_percent.",
    example: 70,
    minimum: 0,
    maximum: 100,
  })
  @ValidateIf((o) => o.company_share_percent === undefined || o.platform_share_percent !== undefined)
  @IsNotEmpty({ message: "platform_share_percent is mandatory when adding a company." })
  @IsNumber()
  @Min(0)
  @Max(100)
  platform_share_percent?: number;

  @ApiPropertyOptional({
    description: "Legacy alias for platform_share_percent (0-100).",
    example: 70,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  company_share_percent?: number;
}

export class UpdateCompanyDto {
  @ApiPropertyOptional({ description: "Updated company name", example: "LogiCorp India Pvt Ltd" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ description: "Updated contact person name", example: "Suresh Nair" })
  @IsOptional()
  @IsString()
  contact_name?: string;

  @ApiPropertyOptional({ description: "Updated email address", example: "new@logicorp.in" })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: "Updated phone number", example: "9000000001" })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: "Updated address", example: "MG Road, Kochi - 682011" })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: "Updated status",
    enum: ["onboarding", "under_review", "verified", "active", "inactive", "suspended"],
  })
  @IsOptional()
  @IsString()
  @IsIn(["onboarding", "under_review", "verified", "active", "inactive", "suspended"])
  status?: CompanyStatus;

  @ApiPropertyOptional({ description: "Updated driver share %", example: 35, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  driver_share_percent?: number;

  @ApiPropertyOptional({ description: "Updated platform share %", example: 65, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  platform_share_percent?: number;

  @ApiPropertyOptional({ description: "Legacy alias for platform share %", example: 65, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  company_share_percent?: number;
}

export class UpdateCompanySplitDto {
  @ApiProperty({ description: "Driver revenue share % (must sum to 100 with platform_share_percent)", example: 30, minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  driver_share_percent: number;

  @ApiPropertyOptional({ description: "Platform revenue share % (must sum to 100 with driver_share_percent)", example: 70, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  platform_share_percent?: number;

  @ApiPropertyOptional({ description: "Legacy alias for platform_share_percent", example: 70, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  company_share_percent?: number;
}

export class QueryCompanyDto {
  @ApiPropertyOptional({
    description: "Filter by company status",
    enum: ["onboarding", "under_review", "verified", "active", "inactive", "suspended"],
    example: "verified",
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: "Search by name, email, phone, or contact name", example: "LogiCorp" })
  @IsOptional()
  @IsString()
  search?: string;
}

export class UploadCompanyDocumentDto {
  @ApiProperty({
    description: "Document type identifier",
    example: "gst_certificate",
    enum: ["gst_certificate", "pan_card", "trade_license", "incorporation_certificate", "other"],
  })
  @IsString()
  @IsNotEmpty({ message: "Document type is required" })
  document_type: string;

  @ApiPropertyOptional({ description: "Document expiry date (YYYY-MM-DD)", example: "2027-12-31" })
  @IsOptional()
  @IsString()
  expiry_date?: string;

  @ApiPropertyOptional({ description: "Admin notes about this document", example: "GST valid till 2027" })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCompanyDocumentStatusDto {
  @ApiProperty({
    description: "New verification status for the document",
    enum: ["pending", "verified", "rejected"],
    example: "verified",
  })
  @IsString()
  @IsIn(["pending", "verified", "rejected"], {
    message: "Verification status must be one of: pending, verified, rejected",
  })
  status: "pending" | "verified" | "rejected";

  @ApiPropertyOptional({
    description: "Admin notes — required when rejecting a document",
    example: "Document scan is too blurry to read",
  })
  @IsOptional()
  @IsString()
  notes?: string;
}