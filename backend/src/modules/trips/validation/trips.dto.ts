import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateTripDto {
  @IsInt()
  order_id: number;

  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(0)
  trip_amount: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CloseTripDto {
  @IsString()
  @IsNotEmpty()
  @Length(6, 6)
  otp: string;
}
