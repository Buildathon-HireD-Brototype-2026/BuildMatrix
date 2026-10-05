import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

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
}

export class VerifyInvoiceDto {
  @IsEnum(['approved', 'rejected'])
  status: 'approved' | 'rejected';

  @IsOptional()
  @IsString()
  comments?: string;
}
