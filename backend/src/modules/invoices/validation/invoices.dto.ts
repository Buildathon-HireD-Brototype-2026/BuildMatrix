import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class GenerateInvoiceDto {
  @ApiProperty({ example: 1, description: 'Company ID to invoice' })
  @IsInt()
  company_id: number;

  @ApiProperty({ example: 10, description: 'Billing month (1-12)' })
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @ApiProperty({ example: 2026, description: 'Billing year' })
  @IsInt()
  @Min(2020)
  year: number;

  @ApiPropertyOptional({ example: 1, description: 'Administrator creating the invoice' })
  @IsOptional()
  @IsInt()
  created_by?: number;
}

export class GenerateStatementDto {
  @ApiPropertyOptional({ example: 1, description: 'Target company ID' })
  @IsOptional()
  @IsInt()
  company_id?: number;

  @ApiPropertyOptional({ example: 10, description: 'Billing month (1-12)' })
  @IsOptional()
  @IsInt()
  month?: number;

  @ApiPropertyOptional({ example: 2026, description: 'Billing year' })
  @IsOptional()
  @IsInt()
  year?: number;
}

export class VerifyInvoiceDto {
  @ApiProperty({ enum: ['approved', 'rejected'], example: 'approved', description: 'Verification decision' })
  @IsEnum(['approved', 'rejected'])
  status: 'approved' | 'rejected';

  @ApiPropertyOptional({ example: 'All freight trips and tolls verified', description: 'Verification audit remarks' })
  @IsOptional()
  @IsString()
  comments?: string;
}

export class CreateInvoiceItemDto {
  @ApiProperty({ example: 'Freight service for ORD-00101', description: 'Line item description' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ example: 1, description: 'Trip count or quantity' })
  @IsNumber()
  @Min(0.01)
  quantity: number;

  @ApiProperty({ example: 3500.00, description: 'Unit price in INR' })
  @IsNumber()
  @Min(0)
  unit_price: number;

  @ApiPropertyOptional({ example: 3500.00, description: 'Line total amount in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;
}

export class CreateInvoiceDto {
  @ApiProperty({ example: 1, description: 'B2B Company ID' })
  @IsInt()
  company_id: number;

  @ApiPropertyOptional({ example: 10, description: 'Associated monthly statement ID' })
  @IsOptional()
  @IsInt()
  statement_id?: number;

  @ApiProperty({ example: 'INV-202610-001', description: 'Unique public invoice reference number' })
  @IsString()
  @IsNotEmpty()
  invoice_number: string;

  @ApiPropertyOptional({ example: 1, description: 'Customer or partner user ID' })
  @IsOptional()
  @IsInt()
  customer_id?: number;

  @ApiProperty({ example: '2026-10-31', description: 'Invoice issue date (YYYY-MM-DD)' })
  @IsString()
  @IsNotEmpty()
  issue_date: string;

  @ApiProperty({ example: '2026-11-15', description: 'Payment due date (YYYY-MM-DD)' })
  @IsString()
  @IsNotEmpty()
  due_date: string;

  @ApiPropertyOptional({ example: 10000.00, description: 'Pre-tax freight subtotal in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  subtotal?: number;

  @ApiPropertyOptional({ example: 1800.00, description: 'GST tax amount (18%) in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tax_amount?: number;

  @ApiPropertyOptional({ example: 0.00, description: 'Commercial discount in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({ example: 11800.00, description: 'Final gross total amount payable in INR' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  total_amount?: number;

  @ApiPropertyOptional({
    enum: ['unpaid', 'pending', 'payment_submitted', 'in_progress', 'partial', 'paid', 'overdue'],
    example: 'unpaid',
    description: 'Current invoice payment status',
  })
  @IsOptional()
  @IsEnum(['unpaid', 'pending', 'payment_submitted', 'in_progress', 'partial', 'paid', 'overdue'])
  payment_status?: 'unpaid' | 'pending' | 'payment_submitted' | 'in_progress' | 'partial' | 'paid' | 'overdue';

  @ApiPropertyOptional({ type: () => [CreateInvoiceItemDto], description: 'Itemized billing line items' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items?: CreateInvoiceItemDto[];
}

export class CreateStatementDto {
  @ApiProperty({ example: 1, description: 'Company ID' })
  @IsInt()
  company_id: number;

  @ApiProperty({ example: 1, description: 'Company ledger wallet ID' })
  @IsInt()
  wallet_id: number;

  @ApiProperty({ example: '2026-10-01', description: 'Statement start date (YYYY-MM-DD)' })
  @IsString()
  @IsNotEmpty()
  start_date: string;

  @ApiProperty({ example: '2026-10-31', description: 'Statement end date (YYYY-MM-DD)' })
  @IsString()
  @IsNotEmpty()
  end_date: string;

  @ApiProperty({ example: 0.00, description: 'Opening balance in INR' })
  @IsNumber()
  @Min(0)
  opening_balance: number;

  @ApiProperty({ example: 25000.00, description: 'Total credits in INR' })
  @IsNumber()
  @Min(0)
  total_credits: number;

  @ApiProperty({ example: 0.00, description: 'Total debits in INR' })
  @IsNumber()
  @Min(0)
  total_debits: number;

  @ApiProperty({ example: 25000.00, description: 'Closing balance in INR' })
  @IsNumber()
  @Min(0)
  closing_balance: number;
}

export class SubmitPaymentProofDto {
  @ApiProperty({ example: 'UTR987654321012', description: 'Bank transfer Unique Transaction Reference (UTR)' })
  @IsString()
  @IsNotEmpty()
  utr_number: string;

  @ApiProperty({ example: '2026-10-31', description: 'Date of NEFT/RTGS transaction (YYYY-MM-DD)' })
  @IsString()
  @IsNotEmpty()
  payment_date: string;

  @ApiPropertyOptional({ example: 'HDFC Bank', description: 'Remitting bank name' })
  @IsOptional()
  @IsString()
  bank_name?: string;

  @ApiPropertyOptional({ example: 'NEFT', description: 'Payment channel (NEFT, RTGS, IMPS, UPI)' })
  @IsOptional()
  @IsString()
  payment_method?: string;

  @ApiPropertyOptional({ example: 11800.00, description: 'Amount paid in INR' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paid_amount?: number;

  @ApiPropertyOptional({ example: 'Full settlement for October freight services', description: 'Payer remarks' })
  @IsOptional()
  @IsString()
  payment_notes?: string;
}

export class VerifyPaymentDto {
  @ApiProperty({
    enum: ['approve', 'reject'],
    example: 'approve',
    description: 'Admin verification decision for submitted payment proof',
  })
  @IsEnum(['approve', 'reject'], { message: 'action must be either approve or reject' })
  action: 'approve' | 'reject';

  @ApiPropertyOptional({
    example: 'Bank deposit confirmed in HireD account',
    description: 'Audit remarks for approval or rejection',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
