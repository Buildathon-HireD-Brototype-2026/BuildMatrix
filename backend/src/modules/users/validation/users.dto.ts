import { IsEnum, IsOptional, IsString, IsInt } from 'class-validator';

export class UpdateUserStatusDto {
  @IsEnum(['active', 'blocked', 'pending'])
  status: 'active' | 'blocked' | 'pending';
}

export class UpdateUserCompanyDto {
  @IsInt()
  company_id: number;
}
