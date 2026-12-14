import { IsEmail, IsNotEmpty, IsString, MinLength, MaxLength, Matches, IsEnum, IsOptional, IsInt } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    example: 'admin1@hired.com',
    description: 'User login email address',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Must be a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  email: string;

  @ApiProperty({
    example: 'Password123',
    description: 'User account password',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}

export class AdminLoginDto {
  @ApiProperty({
    example: 'admin1@hired.com',
    description: 'Administrator email address',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Must be a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  email: string;

  @ApiProperty({
    example: 'Password123',
    description: 'Administrator account password',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}

export class CompanyLoginDto {
  @ApiProperty({
    example: 'partner@apexlogistics.com',
    description: 'Corporate partner company email address',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Must be a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  email: string;

  @ApiProperty({
    example: 'Password123',
    description: 'Corporate company account password',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}

export class DriverLoginDto {
  @ApiProperty({
    example: '9888877777',
    description: 'Driver registered 10-digit Indian mobile number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,9}[-.\s]?\d{1,9}$/, {
    message: 'Must be a valid phone number (10-15 digits)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  phone: string;

  @ApiProperty({
    example: 'Password123',
    description: 'Driver account password',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  password: string;
}

export class DriverSendOtpDto {
  @ApiProperty({
    example: '9888877777',
    description: 'Driver 10-digit mobile number for OTP dispatch',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,9}[-.\s]?\d{1,9}$/, {
    message: 'Must be a valid phone number (10-15 digits)',
  })
  phone: string;
}

export class DriverVerifyOtpDto {
  @ApiProperty({
    example: '9888877777',
    description: 'Driver 10-digit mobile number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,9}[-.\s]?\d{1,9}$/, {
    message: 'Must be a valid phone number (10-15 digits)',
  })
  phone: string;

  @ApiProperty({
    example: '123456',
    description: '6-digit numeric verification OTP',
  })
  @IsString()
  @IsNotEmpty({ message: 'OTP code is required' })
  @MinLength(6, { message: 'OTP code must be 6 digits' })
  @MaxLength(6, { message: 'OTP code must be 6 digits' })
  otp_code: string;
}

export class DriverRegisterDto {
  @ApiProperty({
    example: 'Rajesh Kumar',
    description: 'Driver full legal name',
  })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MinLength(3, { message: 'Full name must be at least 3 characters long' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters' })
  @Matches(/^[a-zA-Z\s.'-]+$/, {
    message: 'Full name can only contain letters, spaces, hyphens, and apostrophes',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name: string;

  @ApiPropertyOptional({
    example: 'rajesh.kumar@gmail.com',
    description: 'Driver optional email address',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email?: string;

  @ApiProperty({
    example: '9888877777',
    description: 'Driver 10-digit mobile phone number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @MinLength(10, { message: 'Phone number must be at least 10 digits' })
  @MaxLength(15, { message: 'Phone number cannot exceed 15 digits' })
  @Matches(/^(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,9}[-.\s]?\d{1,9}$/, {
    message: 'Must be a valid phone number format',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  phone: string;

  @ApiProperty({
    example: 'Rajesh@2026',
    description: 'Driver account password (minimum 8 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(100, { message: 'Password cannot exceed 100 characters' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  password: string;
}

export class RegisterDto {
  @ApiProperty({
    example: 'Operations Lead',
    description: 'User display name',
  })
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  @MinLength(2, { message: 'Name must be at least 2 characters long' })
  name: string;

  @ApiProperty({
    example: 'ops@hired.com',
    description: 'User email address',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  email: string;

  @ApiProperty({
    example: 'Password123',
    description: 'User account password (minimum 6 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password: string;

  @ApiPropertyOptional({
    enum: ['admin', 'partner', 'driver'],
    default: 'driver',
    description: 'Assigned platform role',
  })
  @IsOptional()
  @IsEnum(['admin', 'partner', 'driver'])
  role?: 'admin' | 'partner' | 'driver' = 'driver';

  @ApiPropertyOptional({
    example: 1,
    description: 'Linked company ID if role is partner',
  })
  @IsOptional()
  @IsInt()
  company_id?: number;

  @ApiPropertyOptional({
    example: '9876543210',
    description: 'Contact phone number',
  })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class RefreshTokenDto {
  @ApiPropertyOptional({
    example: 'eyJhbGciOiJIUzI1NiIsIn...',
    description: 'Rotatable refresh token (optional if provided via HTTP-only cookie)',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export class DriverForgotPasswordDto {
  @ApiProperty({
    example: '9888877777',
    description: 'Driver registered 10-digit mobile number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,9}[-.\s]?\d{1,9}$/, {
    message: 'Must be a valid phone number (10-15 digits)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  phone: string;
}

export class DriverResetPasswordDto {
  @ApiProperty({
    example: '9888877777',
    description: 'Driver registered 10-digit mobile number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,9}[-.\s]?\d{1,9}$/, {
    message: 'Must be a valid phone number (10-15 digits)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  phone: string;

  @ApiProperty({
    example: '123456',
    description: '6-digit numeric OTP code received via SMS',
  })
  @IsString()
  @IsNotEmpty({ message: 'OTP code is required' })
  @MinLength(6, { message: 'OTP code must be 6 digits' })
  @MaxLength(6, { message: 'OTP code must be 6 digits' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  otp: string;

  @ApiProperty({
    example: 'NewPassword@2026',
    description: 'New account password (minimum 8 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'New password must be at least 8 characters long' })
  @MaxLength(100, { message: 'New password must not exceed 100 characters' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  newPassword: string;

  @ApiProperty({
    example: 'NewPassword@2026',
    description: 'Matching confirmation of new password',
  })
  @IsString()
  @IsNotEmpty({ message: 'Confirm password is required' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  confirmPassword: string;
}

export class CompanyForgotPasswordDto {
  @ApiProperty({
    example: 'partner@apexlogistics.com',
    description: 'Corporate partner email address for reset OTP',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;
}

export class CompanyResetPasswordDto {
  @ApiProperty({
    example: 'partner@apexlogistics.com',
    description: 'Corporate partner email address',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email address is required' })
  email: string;

  @ApiPropertyOptional({
    example: '123456',
    description: '6-digit numeric OTP code received via email',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit number' })
  otp?: string;

  @ApiPropertyOptional({
    example: 'reset-token-xyz',
    description: 'Optional reset token',
  })
  @IsOptional()
  @IsString()
  token?: string;

  @ApiProperty({
    example: 'Company@2026',
    description: 'New corporate account password (minimum 8 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'New password must be at least 8 characters long' })
  @MaxLength(100, { message: 'New password must not exceed 100 characters' })
  newPassword: string;

  @ApiProperty({
    example: 'Company@2026',
    description: 'Matching confirmation of new password',
  })
  @IsString()
  @IsNotEmpty({ message: 'Confirm password is required' })
  confirmPassword: string;
}
