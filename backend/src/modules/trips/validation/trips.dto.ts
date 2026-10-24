import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateTripDto {
  @IsInt()
  order_id: number;

  @IsOptional()
  @IsInt()
  driver_id?: number | null;

  @IsNumber()
  @Min(0)
  trip_amount: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsInt()
  estimated_duration_minutes?: number;

  @IsOptional()
  @IsNumber()
  estimated_distance_km?: number;

  @IsOptional()
  @IsDateString()
  eta?: string;
}

export class AssignDriverDto {
  @IsInt()
  driver_id: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsBoolean()
  allow_ongoing_reassignment?: boolean;

  @IsOptional()
  @IsString()
  reassignment_reason?: string;
}

export class UpdateTripAmountDto {
  @IsNumber()
  @Min(0)
  trip_amount: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class StartTripDto {
  @IsOptional()
  @IsString()
  start_selfie_url?: string;
}

export class CloseTripDto {
  @IsString()
  @IsNotEmpty()
  @Length(6, 6)
  otp: string;

  @IsOptional()
  @IsString()
  closure_selfie_url?: string;
}
