import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreditWalletDto {
  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsInt()
  trip_id?: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class DebitWalletDto {
  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;
}
