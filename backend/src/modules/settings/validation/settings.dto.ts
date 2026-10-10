import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAuthSettingsDto {
  @ApiPropertyOptional({
    description: 'Require OTP verification for driver mobile signup',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  otpVerificationEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Configured bypass/demo OTP code',
    example: '123456',
  })
  @IsOptional()
  @IsString()
  demoOtp?: string;
}
