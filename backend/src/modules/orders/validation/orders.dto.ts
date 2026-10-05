import { IsInt, IsNotEmpty, IsString, IsOptional, IsNumber, Min } from 'class-validator';

export class CreateOrderDto {
  @IsInt()
  company_id: number;

  @IsString()
  @IsNotEmpty()
  pickup_location: string;

  @IsString()
  @IsNotEmpty()
  drop_location: string;

  @IsString()
  @IsNotEmpty()
  requested_date: string;

  @IsString()
  @IsNotEmpty()
  requested_time: string;

  @IsOptional()
  @IsString()
  vehicle_type?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  passenger_count?: number;

  @IsOptional()
  @IsNumber()
  estimated_amount?: number;
}

export class AcceptOrderDto {
  @IsInt()
  driver_id: number;

  @IsNumber()
  @Min(0)
  trip_amount: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class RejectOrderDto {
  @IsString()
  @IsNotEmpty()
  rejection_reason: string;
}
