import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ProcessPayrollDto {
  @ApiProperty({ example: 101, description: 'ID of closed trip to calculate and process payroll payout for' })
  @IsInt()
  trip_id: number;
}

export class UpdatePaymentStatusDto {
  @ApiProperty({
    enum: ['pending', 'paid'],
    example: 'paid',
    description: 'Settlement payment status',
  })
  @IsEnum(['pending', 'paid'])
  payment_status: 'pending' | 'paid';
}

export class CreatePayrollDto {
  @ApiProperty({ example: 1, description: 'Associated company ID' })
  @IsInt()
  company_id: number;

  @ApiProperty({ example: 5, description: 'Driver or employee user ID' })
  @IsInt()
  employee_id: number;

  @ApiProperty({ example: 15000.00, description: 'Basic salary in INR' })
  @IsNumber()
  @Min(0)
  basic_salary: number;

  @ApiPropertyOptional({ example: 2000.00, description: 'Monthly allowances in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  allowances?: number;

  @ApiPropertyOptional({ example: 500.00, description: 'Deductions in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  deductions?: number;

  @ApiProperty({ example: '2026-10', description: 'Payroll cycle month (YYYY-MM)' })
  @IsString()
  @IsNotEmpty()
  payroll_month: string;

  @ApiPropertyOptional({
    enum: ['pending', 'paid', 'failed'],
    example: 'pending',
    description: 'Payment settlement status',
  })
  @IsOptional()
  @IsEnum(['pending', 'paid', 'failed'])
  payment_status?: 'pending' | 'paid' | 'failed';
}
