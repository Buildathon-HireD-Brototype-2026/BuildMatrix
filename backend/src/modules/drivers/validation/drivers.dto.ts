import { IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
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
  @Matches(/^(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})$/, {
    message: 'Date of birth must be in YYYY-MM-DD or DD/MM/YYYY format',
  })
  date_of_birth: string;

  @IsString()
  @IsNotEmpty({ message: 'Gender is required' })
  gender: string;

  @IsNotEmpty({ message: 'Residential address is required' })
  address: any;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  email?: string;
}

export class KycStepSelfieDto {
  @IsOptional()
  @IsString()
  selfie_url?: string;

  @IsOptional()
  @IsString()
  selfieUrl?: string;
}

export class KycStepDocumentDto {
  @IsOptional()
  @IsString()
  front_image_url?: string;

  @IsOptional()
  @IsString()
  frontImageUrl?: string;

  @IsOptional()
  @IsString()
  back_image_url?: string;

  @IsOptional()
  @IsString()
  backImageUrl?: string;

  @IsOptional()
  @IsString()
  document_number?: string;

  @IsOptional()
  @IsString()
  documentNumber?: string;

  @IsOptional()
  @IsString()
  expiry_date?: string;

  @IsOptional()
  @IsString()
  expiryDate?: string;

  @IsOptional()
  @IsString()
  issue_date?: string;

  @IsOptional()
  @IsString()
  issueDate?: string;

  @IsOptional()
  @IsString()
  id_type?: string;

  @IsOptional()
  @IsString()
  id_sub_type?: string;

  @IsOptional()
  @IsString()
  idSubType?: string;

  @IsOptional()
  license_types?: any;

  @IsOptional()
  licenseTypes?: any;
}

export class KycStepNomineeDto {
  @IsOptional()
  @IsString()
  nominee_name?: string;

  @IsOptional()
  @IsString()
  nomineeName?: string;

  @IsOptional()
  @IsString()
  nominee_relation?: string;

  @IsOptional()
  @IsString()
  nomineeRelation?: string;

  @IsOptional()
  @IsString()
  nominee_relationship?: string;

  @IsOptional()
  @IsString()
  nomineeRelationship?: string;

  @IsOptional()
  @IsString()
  nominee_dob?: string;

  @IsOptional()
  @IsString()
  nomineeDob?: string;

  @IsOptional()
  @IsString()
  nominee_id_type?: string;

  @IsOptional()
  @IsString()
  nomineeIdType?: string;

  @IsOptional()
  @IsString()
  nominee_id_url?: string;

  @IsOptional()
  @IsString()
  nomineeIdUrl?: string;

  @IsOptional()
  @IsString()
  nominee_id_number?: string;

  @IsOptional()
  @IsString()
  nomineeIdNumber?: string;

  @IsOptional()
  @IsString()
  nominee_phone?: string;

  @IsOptional()
  @IsString()
  nomineePhone?: string;
}

export class AdminApproveKycDto {
  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  custom_message?: string;

  @IsOptional()
  @IsBoolean()
  send_notification?: boolean;
}

export class AdminRejectKycDto {
  @IsOptional()
  @IsString()
  rejection_reason?: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rejected_fields?: string[];
}

export class CreateAvailabilitySlotDto {
  @IsNotEmpty({ message: 'Date is required (YYYY-MM-DD)' })
  @IsString()
  date: string;

  @IsNotEmpty({ message: 'Start time is required (HH:mm)' })
  @IsString()
  start_time: string;

  @IsNotEmpty({ message: 'End time is required (HH:mm)' })
  @IsString()
  end_time: string;

  @IsOptional()
  @IsIn(['available', 'booked', 'unavailable', 'leave'])
  status?: 'available' | 'booked' | 'unavailable' | 'leave';

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateAvailabilitySlotDto {
  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  start_time?: string;

  @IsOptional()
  @IsString()
  end_time?: string;

  @IsOptional()
  @IsIn(['available', 'booked', 'unavailable', 'leave'])
  status?: 'available' | 'booked' | 'unavailable' | 'leave';

  @IsOptional()
  @IsString()
  notes?: string;
}

export class SavePushTokenDto {
  @IsString()
  @IsNotEmpty({ message: 'Expo push token is required' })
  expo_push_token: string;
}

