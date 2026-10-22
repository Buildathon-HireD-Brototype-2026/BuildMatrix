import {
  IsArray, IsBoolean, IsEnum, IsIn, IsInt,
  IsNotEmpty, IsOptional, IsString, Matches, MaxLength,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { LicenseTypeOption } from "../model/drivers.model";

export class CreateDriverProfileDto {
  @ApiProperty({ description: "User ID to link the driver profile to", example: 14 })
  @IsInt()
  user_id: number;

  @ApiPropertyOptional({ description: "Date of birth (YYYY-MM-DD)", example: "1995-07-01" })
  @IsOptional()
  @IsString()
  date_of_birth?: string;

  @ApiPropertyOptional({ description: "Driving licence number", example: "KL0720190012345" })
  @IsOptional()
  @IsString()
  license_number?: string;

  @ApiPropertyOptional({ description: "Licence expiry date (YYYY-MM-DD)", example: "2030-02-10" })
  @IsOptional()
  @IsString()
  license_expiry?: string;

  @ApiProperty({
    description: "Endorsed vehicle categories on the licence",
    isArray: true,
    enum: ["bike", "car", "heavy_vehicle", "three_wheeler"],
    example: ["car", "bike"],
  })
  @IsArray()
  @IsEnum(["bike", "car", "heavy_vehicle", "three_wheeler"], { each: true })
  license_types: LicenseTypeOption[];
}

export class UploadDocumentDto {
  @ApiProperty({
    description: "Type of document being uploaded",
    enum: ["license", "identity", "selfie"],
    example: "license",
  })
  @IsEnum(["license", "identity", "selfie"])
  document_type: "license" | "identity" | "selfie";

  @ApiPropertyOptional({ description: "Document expiry date (YYYY-MM-DD)", example: "2030-12-31" })
  @IsOptional()
  @IsString()
  expiry_date?: string;
}

export class UpdateDriverProfileDto {
  @ApiPropertyOptional({ description: "Driver full legal name", example: "Sidharth T", maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-zA-Z\s.'"\\-]+$/, { message: "Name can only contain letters, spaces, and common punctuation" })
  name?: string;

  @ApiPropertyOptional({ description: "Date of birth (YYYY-MM-DD)", example: "1995-07-01" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "Date of birth must be in YYYY-MM-DD format" })
  date_of_birth?: string;

  @ApiPropertyOptional({ description: "Driving licence number", example: "KL0720190012345", maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  license_number?: string;

  @ApiPropertyOptional({ description: "Licence expiry date (YYYY-MM-DD)", example: "2030-02-10" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "License expiry must be in YYYY-MM-DD format" })
  license_expiry?: string;

  @ApiPropertyOptional({
    description: "Endorsed vehicle categories",
    isArray: true,
    enum: ["bike", "car", "heavy_vehicle", "three_wheeler"],
    example: ["car"],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(["bike", "car", "heavy_vehicle", "three_wheeler"], { each: true })
  license_types?: LicenseTypeOption[];
}

export class KycPresignedUrlDto {
  @ApiProperty({
    description: "Upload slot identifier",
    example: "dl_front",
    enum: ["dl_front", "dl_back", "selfie", "id_front", "id_back", "pan_front", "pcc_front", "nominee_id"],
  })
  @IsString()
  @IsNotEmpty()
  slot: string;

  @ApiPropertyOptional({ description: "MIME type of the file being uploaded", example: "image/jpeg" })
  @IsOptional()
  @IsString()
  mimeType?: string;

  @ApiPropertyOptional({ description: "Alias for mimeType", example: "image/jpeg" })
  @IsOptional()
  @IsString()
  mime_type?: string;
}

export class KycStepPersonalDto {
  @ApiProperty({
    description: "Date of birth in YYYY-MM-DD or DD/MM/YYYY format",
    example: "01/07/1995",
  })
  @IsString()
  @Matches(/^(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})$/, {
    message: "Date of birth must be in YYYY-MM-DD or DD/MM/YYYY format",
  })
  date_of_birth: string;

  @ApiProperty({ description: "Driver gender", example: "male", enum: ["male", "female", "other"] })
  @IsString()
  @IsNotEmpty()
  gender: string;

  @ApiProperty({
    description: "Residential address object with district, state, pincode",
    example: { district: "Ernakulam", state: "Kerala", pincode: "682017", formatted: "Ernakulam, Kerala - 682017" },
  })
  @IsNotEmpty()
  address: any;

  @ApiPropertyOptional({ description: "Full legal name", example: "Sidharth T" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: "Email address", example: "sidharth@example.com" })
  @IsOptional()
  @IsString()
  email?: string;
}

export class KycStepSelfieDto {
  @ApiPropertyOptional({ description: "R2/S3 storage key for the uploaded selfie photo", example: "kyc/selfies/uuid.jpg" })
  @IsOptional()
  @IsString()
  selfie_url?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for selfie_url", example: "kyc/selfies/uuid.jpg" })
  @IsOptional()
  @IsString()
  selfieUrl?: string;
}

export class KycStepDocumentDto {
  @ApiPropertyOptional({ description: "Storage key for document front image", example: "kyc/docs/dl_front_uuid.jpg" })
  @IsOptional()
  @IsString()
  front_image_url?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for front_image_url" })
  @IsOptional()
  @IsString()
  frontImageUrl?: string;

  @ApiPropertyOptional({ description: "Storage key for document back image", example: "kyc/docs/dl_back_uuid.jpg" })
  @IsOptional()
  @IsString()
  back_image_url?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for back_image_url" })
  @IsOptional()
  @IsString()
  backImageUrl?: string;

  @ApiPropertyOptional({ description: "Document reference number", example: "KL0720190012345" })
  @IsOptional()
  @IsString()
  document_number?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for document_number" })
  @IsOptional()
  @IsString()
  documentNumber?: string;

  @ApiPropertyOptional({ description: "Document expiry date (DD/MM/YYYY)", example: "10/02/2030" })
  @IsOptional()
  @IsString()
  expiry_date?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for expiry_date" })
  @IsOptional()
  @IsString()
  expiryDate?: string;

  @ApiPropertyOptional({ description: "Document issue date (DD/MM/YYYY)", example: "15/01/2025" })
  @IsOptional()
  @IsString()
  issue_date?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for issue_date" })
  @IsOptional()
  @IsString()
  issueDate?: string;

  @ApiPropertyOptional({ description: "Identity sub-type", example: "aadhaar", enum: ["aadhaar", "voter_id"] })
  @IsOptional()
  @IsString()
  id_sub_type?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for id_sub_type" })
  @IsOptional()
  @IsString()
  idSubType?: string;

  @ApiPropertyOptional({ description: "Alias for id_sub_type (legacy)" })
  @IsOptional()
  @IsString()
  id_type?: string;

  @ApiPropertyOptional({
    description: "Licensed vehicle categories on the DL",
    isArray: true,
    enum: ["car", "bike", "heavy_vehicle", "three_wheeler"],
    example: ["car", "bike"],
  })
  @IsOptional()
  license_types?: any;

  @ApiPropertyOptional({ description: "Camel-case alias for license_types" })
  @IsOptional()
  licenseTypes?: any;
}

export class KycStepNomineeDto {
  @ApiPropertyOptional({ description: "Nominee full name", example: "Anitha T" })
  @IsOptional()
  @IsString()
  nominee_name?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for nominee_name" })
  @IsOptional()
  @IsString()
  nomineeName?: string;

  @ApiPropertyOptional({ description: "Relationship to nominee", example: "Spouse" })
  @IsOptional()
  @IsString()
  nominee_relationship?: string;

  @ApiPropertyOptional({ description: "Alias for nominee_relationship" })
  @IsOptional()
  @IsString()
  nominee_relation?: string;

  @ApiPropertyOptional({ description: "Camel-case alias" })
  @IsOptional()
  @IsString()
  nomineeRelationship?: string;

  @ApiPropertyOptional({ description: "Camel-case alias" })
  @IsOptional()
  @IsString()
  nomineeRelation?: string;

  @ApiPropertyOptional({ description: "Nominee date of birth (DD/MM/YYYY)", example: "20/03/1998" })
  @IsOptional()
  @IsString()
  nominee_dob?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for nominee_dob" })
  @IsOptional()
  @IsString()
  nomineeDob?: string;

  @ApiPropertyOptional({ description: "Nominee emergency phone number", example: "9876543210" })
  @IsOptional()
  @IsString()
  nominee_phone?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for nominee_phone" })
  @IsOptional()
  @IsString()
  nomineePhone?: string;

  @ApiPropertyOptional({ description: "Storage key for nominee ID document", example: "kyc/nominee/uuid.jpg" })
  @IsOptional()
  @IsString()
  nominee_id_url?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for nominee_id_url" })
  @IsOptional()
  @IsString()
  nomineeIdUrl?: string;

  @ApiPropertyOptional({ description: "Nominee ID document number", example: "ABCDE1234F" })
  @IsOptional()
  @IsString()
  nominee_id_number?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for nominee_id_number" })
  @IsOptional()
  @IsString()
  nomineeIdNumber?: string;

  @ApiPropertyOptional({ description: "Nominee ID document type", example: "aadhaar" })
  @IsOptional()
  @IsString()
  nominee_id_type?: string;

  @ApiPropertyOptional({ description: "Camel-case alias for nominee_id_type" })
  @IsOptional()
  @IsString()
  nomineeIdType?: string;
}

export class AdminApproveKycDto {
  @ApiPropertyOptional({ description: "Internal approval note for audit trail", example: "All documents verified and clear" })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({
    description: "Custom message to include in the push notification sent to the driver",
    example: "Welcome aboard! You are now cleared for active trip assignments.",
  })
  @IsOptional()
  @IsString()
  custom_message?: string;

  @ApiPropertyOptional({
    description: "Whether to send an instant push + SMS notification to the driver (default: true)",
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  send_notification?: boolean;
}

export class AdminRejectKycDto {
  @ApiPropertyOptional({
    description: "Human-readable rejection explanation shown to the driver in the app",
    example: "Driving Licence scan is blurry and unreadable. Please re-upload a clear photo.",
  })
  @IsOptional()
  @IsString()
  rejection_reason?: string;

  @ApiPropertyOptional({ description: "Alias for rejection_reason" })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({
    description: "List of document/step identifiers that need resubmission",
    isArray: true,
    example: ["driving_licence", "selfie"],
    enum: ["driving_licence", "identity_card", "pan_card", "police_clearance", "selfie", "personal_details", "nominee_details"],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rejected_fields?: string[];
}

export class CreateAvailabilitySlotDto {
  @ApiProperty({ description: "Availability date (YYYY-MM-DD)", example: "2026-10-15" })
  @IsNotEmpty()
  @IsString()
  date: string;

  @ApiProperty({ description: "Shift start time (HH:mm)", example: "08:00" })
  @IsNotEmpty()
  @IsString()
  start_time: string;

  @ApiProperty({ description: "Shift end time (HH:mm)", example: "17:00" })
  @IsNotEmpty()
  @IsString()
  end_time: string;

  @ApiPropertyOptional({
    description: "Slot status",
    enum: ["available", "booked", "unavailable", "leave"],
    default: "available",
    example: "available",
  })
  @IsOptional()
  @IsIn(["available", "booked", "unavailable", "leave"])
  status?: "available" | "booked" | "unavailable" | "leave";

  @ApiPropertyOptional({ description: "Optional shift notes", example: "Available for airport runs only" })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateAvailabilitySlotDto {
  @ApiPropertyOptional({ description: "Updated date (YYYY-MM-DD)", example: "2026-10-16" })
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional({ description: "Updated start time (HH:mm)", example: "09:00" })
  @IsOptional()
  @IsString()
  start_time?: string;

  @ApiPropertyOptional({ description: "Updated end time (HH:mm)", example: "18:00" })
  @IsOptional()
  @IsString()
  end_time?: string;

  @ApiPropertyOptional({
    description: "Updated slot status",
    enum: ["available", "booked", "unavailable", "leave"],
  })
  @IsOptional()
  @IsIn(["available", "booked", "unavailable", "leave"])
  status?: "available" | "booked" | "unavailable" | "leave";

  @ApiPropertyOptional({ description: "Updated notes", example: "Changed to afternoon shift" })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class SavePushTokenDto {
  @ApiProperty({
    description: "Expo push notification token from the driver mobile app",
    example: "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
  })
  @IsString()
  @IsNotEmpty({ message: "Expo push token is required" })
  expo_push_token: string;
}