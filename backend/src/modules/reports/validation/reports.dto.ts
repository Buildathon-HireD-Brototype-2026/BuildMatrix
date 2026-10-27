import { IsOptional, IsString, IsIn } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ReportFilterDto {
  @ApiPropertyOptional({ description: 'Start date filter (YYYY-MM-DD or ISO string)', example: '2026-10-01' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date filter (YYYY-MM-DD or ISO string)', example: '2026-10-31' })
  @IsOptional()
  @IsString()
  endDate?: string;
}

export class BillingIssuesFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({ description: 'Filter by corporate client company ID' })
  @IsOptional()
  @IsString()
  companyId?: string;

  @ApiPropertyOptional({ description: 'Filter by discrepancy or payment status' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class DriverDelaysFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({ description: 'Filter by specific driver ID' })
  @IsOptional()
  @IsString()
  driverId?: string;
}

export class CompanyPerformanceFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({ description: 'Filter by specific company ID' })
  @IsOptional()
  @IsString()
  companyId?: string;
}

export class DriverPayoutsFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({ description: 'Filter by specific driver ID' })
  @IsOptional()
  @IsString()
  driverId?: string;
}

export class TripsReportFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({
    description: 'Filter trips by operational window: live (ongoing), daily (today), monthly (current month), or all',
    enum: ['live', 'daily', 'monthly', 'all'],
    example: 'live',
  })
  @IsOptional()
  @IsIn(['live', 'daily', 'monthly', 'all'])
  filter?: 'live' | 'daily' | 'monthly' | 'all';

  @ApiPropertyOptional({ description: 'Filter by trip status (unassigned, assigned, ongoing, closed, cancelled)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by corporate company ID' })
  @IsOptional()
  @IsString()
  companyId?: string;

  @ApiPropertyOptional({ description: 'Filter by driver ID' })
  @IsOptional()
  @IsString()
  driverId?: string;
}

export class OrdersReportFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({
    description: 'Filter by booking origin channel: portal (B2B client) or admin (manual)',
    enum: ['portal', 'admin'],
    example: 'portal',
  })
  @IsOptional()
  @IsIn(['portal', 'admin'])
  source?: 'portal' | 'admin';

  @ApiPropertyOptional({ description: 'Filter by order lifecycle status (received, accepted, rejected, cancelled)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by company ID' })
  @IsOptional()
  @IsString()
  companyId?: string;
}

export class DriverWorkFilterDto extends ReportFilterDto {
  @ApiPropertyOptional({ description: 'Filter by specific driver ID' })
  @IsOptional()
  @IsString()
  driverId?: string;
}
