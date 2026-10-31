import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreditWalletDto {
  @ApiProperty({ description: 'Numeric Driver ID to credit', example: 14 })
  @IsInt()
  driver_id: number;

  @ApiProperty({ description: 'Credit amount in INR', example: 250.00, minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ description: 'Associated trip ID if credit is trip-related', example: 201 })
  @IsOptional()
  @IsInt()
  trip_id?: number;

  @ApiPropertyOptional({ description: 'Remarks or credit description', example: 'Manual fuel advance' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class DebitWalletDto {
  @ApiProperty({ description: 'Numeric Driver ID to debit', example: 14 })
  @IsInt()
  driver_id: number;

  @ApiProperty({ description: 'Debit deduction amount in INR', example: 100.00, minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ description: 'Reason or description for deduction', example: 'Speeding fine deduction' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class AdminCreditWalletDto {
  @ApiProperty({ description: 'Numeric Driver ID to credit', example: 14 })
  @IsInt()
  driver_id: number;

  @ApiProperty({ description: 'Credit amount in INR (min 1, max 50,000)', example: 500.00, minimum: 1, maximum: 50000 })
  @IsNumber()
  @Min(1, { message: 'Credit amount must be at least ₹1' })
  @Max(50000, { message: 'Credit amount cannot exceed ₹50,000 per transaction' })
  amount: number;

  @ApiProperty({ description: 'Adjustment category', example: 'incentive_bonus' })
  @IsString()
  @IsNotEmpty({ message: 'Adjustment category is required' })
  category: string;

  @ApiProperty({ description: 'Mandatory audit justification reason', minLength: 10, maxLength: 500, example: 'Top performer Diwali incentive for zero cancellations' })
  @IsString()
  @MinLength(10, { message: 'Audit justification reason must be at least 10 characters long' })
  @MaxLength(500, { message: 'Audit justification reason cannot exceed 500 characters' })
  reason: string;

  @ApiPropertyOptional({ description: 'Optional linked trip ID', example: 201 })
  @IsOptional()
  @IsInt()
  trip_id?: number;

  @ApiPropertyOptional({ description: 'External audit reference code', example: 'BONUS-DIWALI-2026' })
  @IsOptional()
  @IsString()
  reference_id?: string;
}

export class AdminDebitWalletDto {
  @ApiProperty({ description: 'Numeric Driver ID to debit', example: 14 })
  @IsInt()
  driver_id: number;

  @ApiProperty({ description: 'Debit amount in INR (min 1, max 50,000)', example: 150.00, minimum: 1, maximum: 50000 })
  @IsNumber()
  @Min(1, { message: 'Debit amount must be at least ₹1' })
  @Max(50000, { message: 'Debit amount cannot exceed ₹50,000 per transaction' })
  amount: number;

  @ApiProperty({ description: 'Adjustment deduction category', example: 'penalty_fee' })
  @IsString()
  @IsNotEmpty({ message: 'Adjustment category is required' })
  category: string;

  @ApiProperty({ description: 'Mandatory audit justification reason', minLength: 10, maxLength: 500, example: 'Speeding telemetry violation on national highway bypass' })
  @IsString()
  @MinLength(10, { message: 'Audit justification reason must be at least 10 characters long' })
  @MaxLength(500, { message: 'Audit justification reason cannot exceed 500 characters' })
  reason: string;

  @ApiPropertyOptional({ description: 'Optional linked trip ID', example: 201 })
  @IsOptional()
  @IsInt()
  trip_id?: number;

  @ApiPropertyOptional({ description: 'External audit reference code', example: 'FINE-SPD-009' })
  @IsOptional()
  @IsString()
  reference_id?: string;
}

export class AdminAdjustWalletDto {
  @ApiProperty({ description: 'Numeric Driver ID to adjust', example: 14 })
  @IsInt()
  driver_id: number;

  @ApiPropertyOptional({ description: 'Adjustment type: credit or debit', enum: ['credit', 'debit'], example: 'credit' })
  @IsOptional()
  @IsEnum(['credit', 'debit'])
  type?: 'credit' | 'debit';

  @ApiProperty({ description: 'Adjustment amount in INR (min 1, max 50,000)', example: 500.00, minimum: 1, maximum: 50000 })
  @IsNumber()
  @Min(1, { message: 'Adjustment amount must be at least ₹1' })
  @Max(50000, { message: 'Adjustment amount cannot exceed ₹50,000 per transaction' })
  amount: number;

  @ApiProperty({ description: 'Adjustment category', example: 'incentive_bonus' })
  @IsString()
  @IsNotEmpty({ message: 'Adjustment category is required' })
  category: string;

  @ApiProperty({ description: 'Mandatory audit justification reason', minLength: 10, maxLength: 500, example: 'Top performer Diwali incentive for zero cancellations' })
  @IsString()
  @MinLength(10, { message: 'Audit justification reason must be at least 10 characters long' })
  @MaxLength(500, { message: 'Audit justification reason cannot exceed 500 characters' })
  reason: string;

  @ApiPropertyOptional({ description: 'Optional linked trip ID', example: 201 })
  @IsOptional()
  @IsInt()
  trip_id?: number;

  @ApiPropertyOptional({ description: 'External audit reference code', example: 'BONUS-DIWALI-2026' })
  @IsOptional()
  @IsString()
  reference_id?: string;
}
