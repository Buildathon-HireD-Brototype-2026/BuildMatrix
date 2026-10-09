import { IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { LicenseTypeOption } from '../model/drivers.model';

export class CreateDriverProfileDto {
  @IsInt()
  user_id: number;

  @IsOptional()
  @IsString()
  date_of_birth?: string;

  @IsOptional()
  @IsString()
  license_number?: string;

  @IsOptional()
  @IsString()
  license_expiry?: string;

  @IsArray()
  @IsEnum(['bike', 'car', 'heavy_vehicle', 'three_wheeler'], {
    each: true,
    message: 'Each license type must be one of: bike, car, heavy_vehicle, three_wheeler',
  })
  license_types: LicenseTypeOption[];
}

export class UploadDocumentDto {
  @IsEnum(['license', 'identity', 'selfie'], {
    message: 'Document type must be one of: license, identity, selfie',
  })
  document_type: 'license' | 'identity' | 'selfie';

  @IsOptional()
  @IsString()
  expiry_date?: string;
}

/**
 * DTO for PATCH /api/v1/driver/profile
 * All fields are optional — driver can update any subset of their profile.
 */
export class UpdateDriverProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Name cannot exceed 100 characters' })
  @Matches(/^[a-zA-Z\s.'"-]+$/, {
    message: 'Name can only contain letters, spaces, and common punctuation',
  })
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date of birth must be in YYYY-MM-DD format',
  })
  date_of_birth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'License number cannot exceed 100 characters' })
  license_number?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'License expiry must be in YYYY-MM-DD format',
  })
  license_expiry?: string;

  @IsOptional()
  @IsArray()
  @IsEnum(['bike', 'car', 'heavy_vehicle', 'three_wheeler'], {
    each: true,
    message: 'Each license type must be one of: bike, car, heavy_vehicle, three_wheeler',
  })
  license_types?: LicenseTypeOption[];
}

export class KycPresignedUrlDto {
  @IsString()
  @IsNotEmpty()
  slot: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  @IsOptional()
  @IsString()
  mime_type?: string;
}

export class KycStepPersonalDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date of birth must be in YYYY-MM-DD format',
  })
  date_of_birth: string;

  @IsString()
  @IsNotEmpty({ message: 'Gender is required' })
  gender: string;

  @IsString()
  @IsNotEmpty({ message: 'Residential address is required' })
  address: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  email?: string;
}

export class KycStepSelfieDto {
  @IsString()
  @IsNotEmpty()
  selfie_url: string;
}

export class KycStepDocumentDto {
  @IsString()
  @IsNotEmpty()
  front_image_url: string;

  @IsOptional()
  @IsString()
  back_image_url?: string;

  @IsOptional()
  @IsString()
  document_number?: string;

  @IsOptional()
  @IsString()
  expiry_date?: string;

  @IsOptional()
  @IsString()
  issue_date?: string;

  @IsOptional()
  @IsString()
  id_type?: string;
}

export class KycStepNomineeDto {
  @IsString()
  @IsNotEmpty()
  nominee_name: string;

  @IsString()
  @IsNotEmpty()
  nominee_relation: string;

  @IsOptional()
  @IsString()
  nominee_dob?: string;

  @IsOptional()
  @IsString()
  nominee_id_type?: string;

  @IsOptional()
  @IsString()
  nominee_id_url?: string;

  @IsOptional()
  @IsString()
  nominee_id_number?: string;
}

export class AdminRejectKycDto {
  @IsString()
  @IsNotEmpty({ message: 'A detailed rejection reason is required' })
  rejection_reason: string;

  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ message: 'At least one rejected field/document must be specified' })
  rejected_fields: string[];
}
