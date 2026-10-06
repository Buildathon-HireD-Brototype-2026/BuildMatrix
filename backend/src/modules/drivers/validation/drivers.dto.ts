import { IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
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

