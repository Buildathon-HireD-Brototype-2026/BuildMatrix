import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class GenerateOtpDto {
  @ApiProperty({
    description: 'Operational purpose for OTP dispatch',
    enum: ['trip_close', 'trip_start', 'driver_login', 'phone_verification'],
    example: 'trip_close',
  })
  @IsEnum(['trip_close', 'trip_start', 'driver_login', 'phone_verification'])
  purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';

  @ApiPropertyOptional({ description: 'Target user ID', example: 14 })
  @IsOptional()
  @IsInt()
  user_id?: number;

  @ApiPropertyOptional({ description: 'Target trip ID for trip closures/starts', example: 201 })
  @IsOptional()
  @IsInt()
  trip_id?: number;
}

export class VerifyOtpDto {
  @ApiProperty({
    description: 'Operational purpose matching OTP generation',
    enum: ['trip_close', 'trip_start', 'driver_login', 'phone_verification'],
    example: 'trip_close',
  })
  @IsEnum(['trip_close', 'trip_start', 'driver_login', 'phone_verification'])
  purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';

  @ApiProperty({ description: '6-digit numeric OTP code', example: '649102' })
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: 'OTP must be a 6-digit numeric string' })
  otp_code: string;

  @ApiPropertyOptional({ description: 'Target user ID', example: 14 })
  @IsOptional()
  @IsInt()
  user_id?: number;

  @ApiPropertyOptional({ description: 'Target trip ID', example: 201 })
  @IsOptional()
  @IsInt()
  trip_id?: number;
}
