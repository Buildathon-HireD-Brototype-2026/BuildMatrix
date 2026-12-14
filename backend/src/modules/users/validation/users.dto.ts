import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt } from 'class-validator';

export class UpdateUserStatusDto {
  @ApiProperty({
    description: 'Updated user account status',
    enum: ['active', 'blocked', 'pending'],
    example: 'active',
  })
  @IsEnum(['active', 'blocked', 'pending'])
  status: 'active' | 'blocked' | 'pending';
}

export class UpdateUserCompanyDto {
  @ApiProperty({
    description: 'Numeric ID of the corporate company to associate user with',
    example: 5,
  })
  @IsInt()
  company_id: number;
}
