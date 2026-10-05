import { IsEmail, IsNotEmpty, IsString, MinLength, IsEnum, IsOptional, IsInt } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Must be a valid email address' })
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password: string;
}

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsEnum(['admin', 'partner', 'driver'])
  role?: 'admin' | 'partner' | 'driver' = 'driver';

  @IsOptional()
  @IsInt()
  company_id?: number;

  @IsOptional()
  @IsString()
  phone?: string;
}
