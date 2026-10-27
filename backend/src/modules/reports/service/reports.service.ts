import { Injectable } from '@nestjs/common';
import { ReportsRepository } from '../repository/reports.repository';
import {
  SystemMetrics,
  BillingIssueItem,
  DriverDelayItem,
  CompanyPerformanceItem,
  DriverPayoutItem,
  TripReportItem,
  OrderReportItem,
  DriverWorkItem,
} from '../model/reports.model';
import {
  BillingIssuesFilterDto,
  DriverDelaysFilterDto,
  CompanyPerformanceFilterDto,
  DriverPayoutsFilterDto,
  TripsReportFilterDto,
  OrdersReportFilterDto,
  DriverWorkFilterDto,
} from '../validation/reports.dto';

@Injectable()
export class ReportsService {
  constructor(private readonly reportsRepository: ReportsRepository) {}

  async getDashboardMetrics(): Promise<SystemMetrics> {
    return this.reportsRepository.getMetrics();
  }

  async getBillingIssues(filter: BillingIssuesFilterDto): Promise<BillingIssueItem[]> {
    return this.reportsRepository.getBillingIssues(filter);
  }

  async getDriverDelays(filter: DriverDelaysFilterDto): Promise<DriverDelayItem[]> {
    return this.reportsRepository.getDriverDelays(filter);
  }

  async getCompanyPerformance(filter: CompanyPerformanceFilterDto): Promise<CompanyPerformanceItem[]> {
    return this.reportsRepository.getCompanyPerformance(filter);
  }

  async getDriverPayouts(filter: DriverPayoutsFilterDto): Promise<DriverPayoutItem[]> {
    return this.reportsRepository.getDriverPayouts(filter);
  }

  async getTripReport(filter: TripsReportFilterDto): Promise<TripReportItem[]> {
    return this.reportsRepository.getTripReport(filter);
  }

  async getOrderReport(filter: OrdersReportFilterDto): Promise<OrderReportItem[]> {
    return this.reportsRepository.getOrderReport(filter);
  }

  async getDriverWork(filter: DriverWorkFilterDto): Promise<DriverWorkItem[]> {
    return this.reportsRepository.getDriverWork(filter);
  }
}
