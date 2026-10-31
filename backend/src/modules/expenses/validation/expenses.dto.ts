import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateExpenseDto {
  @ApiProperty({ description: 'Numeric Trip ID to attach expense claim to', example: 201 })
  @IsInt()
  trip_id: number;

  @ApiProperty({
    description: 'Expense category',
    enum: ['toll', 'parking', 'fuel', 'other'],
    example: 'toll',
  })
  @IsEnum(['toll', 'parking', 'fuel', 'other'])
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';

  @ApiProperty({ description: 'Expense amount in INR', example: 160.00, minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ description: 'Description or toll plaza name', example: 'National Highway FASTag Toll' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'URL of uploaded receipt proof image', example: 'https://storage.hired.com/receipts/toll_201.jpg' })
  @IsOptional()
  @IsString()
  receipt_url?: string;
}

export class CreateCompanyExpenseDto {
  @ApiProperty({ description: 'Numeric Company ID', example: 5 })
  @IsInt()
  company_id: number;

  @ApiProperty({ description: 'Expense category', example: 'office_supplies' })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiProperty({ description: 'Expense amount in INR', example: 2500.00, minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ description: 'Optional description of corporate expense' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Date expense was incurred (YYYY-MM-DD)', example: '2026-10-31' })
  @IsOptional()
  @IsString()
  expense_date?: string;

  @ApiProperty({ description: 'Payment method used', example: 'corporate_card' })
  @IsString()
  @IsNotEmpty()
  payment_method: string;

  @ApiPropertyOptional({ description: 'User ID who recorded the expense', example: 1 })
  @IsOptional()
  @IsInt()
  created_by?: number;
}
