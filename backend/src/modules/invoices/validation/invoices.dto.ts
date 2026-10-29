import { IsArray, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class GenerateInvoiceDto {
  @IsInt()
  company_id: number;

  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @IsInt()
  @Min(2020)
  year: number;

  @IsOptional()
  @IsInt()
  created_by?: number;
}

export class VerifyInvoiceDto {
  @IsEnum(['approved', 'rejected'])
  status: 'approved' | 'rejected';

  @IsOptional()
  @IsString()
  comments?: string;
}

export class CreateInvoiceItemDto {
  @IsString()
  @IsNotEmpty()
  description: string;

  @IsNumber()
  @Min(0.01)
  quantity: number;

  @IsNumber()
  @Min(0)
  unit_price: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;
}

export class CreateInvoiceDto {
  @IsInt()
  company_id: number;

  @IsOptional()
  @IsInt()
  statement_id?: number;

  @IsString()
  @IsNotEmpty()
  invoice_number: string;

  @IsOptional()
  @IsInt()
  customer_id?: number;

  @IsString()
  @IsNotEmpty()
  issue_date: string;

  @IsString()
  @IsNotEmpty()
  due_date: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  subtotal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  tax_amount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  total_amount?: number;

  @IsOptional()
  @IsEnum(['unpaid', 'pending', 'payment_submitted', 'in_progress', 'partial', 'paid', 'overdue'])
  payment_status?: 'unpaid' | 'pending' | 'payment_submitted' | 'in_progress' | 'partial' | 'paid' | 'overdue';

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items?: CreateInvoiceItemDto[];
}

export class CreateStatementDto {
  @IsInt()
  company_id: number;

  @IsInt()
  wallet_id: number;

  @IsString()
  @IsNotEmpty()
  start_date: string;

  @IsString()
  @IsNotEmpty()
  end_date: string;

  @IsNumber()
  @Min(0)
  opening_balance: number;

  @IsNumber()
  @Min(0)
  total_credits: number;

  @IsNumber()
  @Min(0)
  total_debits: number;

  @IsNumber()
  @Min(0)
  closing_balance: number;
}

export class SubmitPaymentProofDto {
  @IsString()
  @IsNotEmpty()
  utr_number: string;

  @IsString()
  @IsNotEmpty()
  payment_date: string;

  @IsOptional()
  @IsString()
  bank_name?: string;

  @IsOptional()
  @IsString()
  payment_method?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paid_amount?: number;

  @IsOptional()
  @IsString()
  payment_notes?: string;
}


export class VerifyPaymentDto {
  @IsEnum(['approve', 'reject'], { message: 'action must be either approve or reject' })
  action: 'approve' | 'reject';

  @IsOptional()
  @IsString()
  notes?: string;
}
