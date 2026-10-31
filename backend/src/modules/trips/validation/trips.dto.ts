import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateTripDto {
  @ApiProperty({ example: 10, description: 'Accepted transport order ID' })
  @IsInt()
  order_id: number;

  @ApiPropertyOptional({ example: 5, description: 'Driver ID to assign immediately (optional)' })
  @IsOptional()
  @IsInt()
  driver_id?: number | null;

  @ApiProperty({ example: 3500.00, description: 'Confirmed gross trip freight amount in INR' })
  @IsNumber()
  @Min(0)
  trip_amount: number;

  @ApiPropertyOptional({ example: 'Client requested closed container truck', description: 'Operational dispatch notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ example: 60, description: 'Estimated trip duration in minutes' })
  @IsOptional()
  @IsInt()
  estimated_duration_minutes?: number;

  @ApiPropertyOptional({ example: 25.5, description: 'Estimated route distance in kilometers' })
  @IsOptional()
  @IsNumber()
  estimated_distance_km?: number;

  @ApiPropertyOptional({ example: '2026-10-31T15:00:00Z', description: 'Estimated time of arrival (ISO 8601 string)' })
  @IsOptional()
  @IsDateString()
  eta?: string;
}

export class AssignDriverDto {
  @ApiProperty({ example: 5, description: 'Driver ID to assign to the trip' })
  @IsInt()
  driver_id: number;

  @ApiPropertyOptional({ example: 'Assigned from daily availability roster', description: 'Dispatcher assignment notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ example: false, description: 'Allow emergency driver reassignment during active transit' })
  @IsOptional()
  @IsBoolean()
  allow_ongoing_reassignment?: boolean;

  @ApiPropertyOptional({ example: 'Vehicle breakdown en-route - replacement driver', description: 'Mandatory reason if reassigning active trip' })
  @IsOptional()
  @IsString()
  reassignment_reason?: string;
}

export class UpdateTripAmountDto {
  @ApiProperty({ example: 4200.00, description: 'Updated trip freight amount in INR' })
  @IsNumber()
  @Min(0)
  trip_amount: number;

  @ApiPropertyOptional({ example: 'Waiting charge and client extra stop approved', description: 'Audit reason for fare change' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateTripEtaDto {
  @ApiPropertyOptional({ description: 'Estimated arrival time (ISO 8601 string)', example: '2026-10-26T14:30:00Z' })
  @IsOptional()
  @IsDateString()
  eta?: string;

  @ApiPropertyOptional({ description: 'Estimated transit duration in minutes', example: 45 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  estimated_duration_minutes?: number;

  @ApiPropertyOptional({ description: 'Optional dispatcher notes or override reason', example: 'Heavy traffic detour on NH-66' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class StartTripDto {
  @ApiPropertyOptional({
    example: 'https://r2.hired.com/selfies/trip-101-start.jpg',
    description: 'Pre-trip driver identity verification selfie image URL',
  })
  @IsOptional()
  @IsString()
  start_selfie_url?: string;
}

export class TripSelfieDto {
  @ApiPropertyOptional({
    example: 'https://r2.hired.com/selfies/trip-101-selfie.jpg',
    description: 'Driver verification selfie image URL',
  })
  @IsOptional()
  @IsString()
  selfie_url?: string;

  @ApiPropertyOptional({
    example: 'https://r2.hired.com/selfies/trip-101-start.jpg',
    description: 'Pre-trip driver identity verification selfie image URL',
  })
  @IsOptional()
  @IsString()
  start_selfie_url?: string;
}

export class LogTripExpenseDto {
  @ApiProperty({
    enum: ['toll', 'parking', 'fuel', 'other'],
    example: 'toll',
    description: 'Expense category',
  })
  @IsEnum(['toll', 'parking', 'fuel', 'other'])
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';

  @ApiProperty({
    example: 250.00,
    description: 'Incurred expense amount in INR',
  })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({
    example: 'FASTag toll booth deduction',
    description: 'Optional expense description',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    example: 'https://r2.hired.com/receipts/toll-receipt-101.jpg',
    description: 'Document proof / receipt URL',
  })
  @IsString()
  @IsNotEmpty()
  receipt_url: string;
}

export class CancelTripDto {
  @ApiPropertyOptional({
    example: 'Client cancelled delivery order prior to departure',
    description: 'Operational cancellation reason',
  })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class CloseTripDto {
  @ApiProperty({
    example: '123456',
    description: '6-digit client delivery verification OTP handed over at destination',
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 6)
  otp: string;

  @ApiPropertyOptional({
    example: 'https://r2.hired.com/selfies/trip-101-close.jpg',
    description: 'Uploaded delivery arrival closure selfie image URL',
  })
  @IsOptional()
  @IsString()
  closure_selfie_url?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Driver confirms either expenses entered or zero expenses occurred',
  })
  @IsOptional()
  @IsBoolean()
  expenses_confirmed?: boolean;
}
