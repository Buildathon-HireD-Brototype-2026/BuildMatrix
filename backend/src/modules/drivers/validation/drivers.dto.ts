import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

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

  @IsEnum(['bike', 'car', 'heavy_vehicle', 'three_wheeler'])
  license_type: 'bike' | 'car' | 'heavy_vehicle' | 'three_wheeler';
}

export class UploadDocumentDto {
  @IsEnum(['license', 'identity'])
  document_type: 'license' | 'identity';

  @IsString()
  @IsNotEmpty()
  document_url: string;

  @IsOptional()
  @IsString()
  expiry_date?: string;
}
