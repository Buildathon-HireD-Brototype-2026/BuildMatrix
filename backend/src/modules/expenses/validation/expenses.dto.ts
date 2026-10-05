import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateExpenseDto {
  @IsInt()
  trip_id: number;

  @IsEnum(['toll', 'parking', 'fuel', 'other'])
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  receipt_url?: string;
}
