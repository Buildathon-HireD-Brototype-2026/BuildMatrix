import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ProcessPayrollDto {
  @IsInt()
  trip_id: number;
}

export class UpdatePaymentStatusDto {
  @IsEnum(['pending', 'paid'])
  payment_status: 'pending' | 'paid';
}

export class CreatePayrollDto {
  @IsInt()
  company_id: number;

  @IsInt()
  employee_id: number;

  @IsNumber()
  @Min(0)
  basic_salary: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  allowances?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  deductions?: number;

  @IsString()
  @IsNotEmpty()
  payroll_month: string;

  @IsOptional()
  @IsEnum(['pending', 'paid', 'failed'])
  payment_status?: 'pending' | 'paid' | 'failed';
}
