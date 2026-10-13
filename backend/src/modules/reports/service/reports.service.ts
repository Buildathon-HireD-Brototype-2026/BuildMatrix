import { Injectable } from '@nestjs/common';
import { ReportsRepository } from '../repository/reports.repository';
import { SystemMetrics } from '../model/reports.model';

@Injectable()
export class ReportsService {
  constructor(private readonly reportsRepository: ReportsRepository) {}

  async getDashboardMetrics(): Promise<SystemMetrics> {
    return this.reportsRepository.getMetrics();
  }
}
