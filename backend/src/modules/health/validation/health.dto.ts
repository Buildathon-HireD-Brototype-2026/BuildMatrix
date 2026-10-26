import { ApiProperty } from '@nestjs/swagger';

export class HealthDataDto {
  @ApiProperty({ example: 'ok' })
  status: string;

  @ApiProperty({ example: 12.34 })
  uptime: number;

  @ApiProperty({ example: '2026-10-07T09:30:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: 'development' })
  environment: string;
}

export class HealthResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'HireD API is running' })
  message: string;

  @ApiProperty({ type: HealthDataDto })
  data: HealthDataDto;
}
