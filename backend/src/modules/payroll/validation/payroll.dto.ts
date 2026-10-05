import { IsEnum, IsInt, IsNumber, Min } from 'class-validator';

export class ProcessPayrollDto {
  @IsInt()
  trip_id: number;
}

export class UpdatePaymentStatusDto {
  @IsEnum(['pending', 'paid'])
  payment_status: 'pending' | 'paid';
}
