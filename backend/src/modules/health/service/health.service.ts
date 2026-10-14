import { Injectable, Optional } from '@nestjs/common';
import { HealthRepository } from '../repository/health.repository';
import { HealthResponse } from '../types/health.types';

@Injectable()
export class HealthService {
  constructor(@Optional() private readonly healthRepository?: HealthRepository) {}

  getHealth(): HealthResponse {
    return {
      success: true,
      message: 'HireD API is running',
      data: {
        status: 'ok',
        uptime: Number(process.uptime().toFixed(2)),
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
      },
    };
  }

  async checkDatabase(): Promise<boolean> {
    if (!this.healthRepository) return true;
    return this.healthRepository.pingDatabase();
  }
}
