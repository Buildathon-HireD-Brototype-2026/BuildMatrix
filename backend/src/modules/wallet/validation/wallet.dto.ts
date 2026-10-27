import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreditWalletDto {
  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsInt()
  trip_id?: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class DebitWalletDto {
  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class AdminCreditWalletDto {
  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(1, { message: 'Credit amount must be at least ₹1' })
  @Max(50000, { message: 'Credit amount cannot exceed ₹50,000 per transaction' })
  amount: number;

  @IsString()
  @IsNotEmpty({ message: 'Adjustment category is required' })
  category: string;

  @IsString()
  @MinLength(10, { message: 'Audit justification reason must be at least 10 characters long' })
  @MaxLength(500, { message: 'Audit justification reason cannot exceed 500 characters' })
  reason: string;

  @IsOptional()
  @IsInt()
  trip_id?: number;

  @IsOptional()
  @IsString()
  reference_id?: string;
}
