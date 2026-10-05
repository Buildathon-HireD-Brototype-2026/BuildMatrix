import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class GenerateOtpDto {
  @IsEnum(['trip_close', 'trip_start', 'driver_login', 'phone_verification'])
  purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';

  @IsOptional()
  @IsInt()
  user_id?: number;

  @IsOptional()
  @IsInt()
  trip_id?: number;
}

export class VerifyOtpDto {
  @IsEnum(['trip_close', 'trip_start', 'driver_login', 'phone_verification'])
  purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';

  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: 'OTP must be a 6-digit numeric string' })
  otp_code: string;

  @IsOptional()
  @IsInt()
  user_id?: number;

  @IsOptional()
  @IsInt()
  trip_id?: number;
}
