import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ReportsService } from '../service/reports.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES } from '../../../shared/constants/messages';
import { REPORTS_ROUTES } from '../routes/reports.routes';
import {
  BillingIssuesFilterDto,
  DriverDelaysFilterDto,
  CompanyPerformanceFilterDto,
  DriverPayoutsFilterDto,
  TripsReportFilterDto,
  OrdersReportFilterDto,
  DriverWorkFilterDto,
} from '../validation/reports.dto';

@ApiTags('Reports & Analytics')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller([REPORTS_ROUTES.ROOT, REPORTS_ROUTES.ADMIN_ROOT])
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get(REPORTS_ROUTES.METRICS)
  @ApiOperation({ summary: 'Get operational KPI metrics and system counters' })
  @ApiResponse({ status: 200, description: 'Operational dashboard metrics retrieved successfully' })
  async getDashboardMetrics() {
    const data = await this.reportsService.getDashboardMetrics();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.BILLING_ISSUES)
  @ApiOperation({ summary: 'PRD 5.5 Report 1: Billing Issues and Fare/Invoice Discrepancies' })
  @ApiResponse({ status: 200, description: 'Billing issues report retrieved successfully' })
  async getBillingIssues(@Query() filter: BillingIssuesFilterDto) {
    const data = await this.reportsService.getBillingIssues(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.DRIVER_DELAYS)
  @ApiOperation({ summary: 'PRD 5.5 Report 2: Driver Delays & Transit Duration Reliability' })
  @ApiResponse({ status: 200, description: 'Driver delay tracking report retrieved successfully' })
  async getDriverDelays(@Query() filter: DriverDelaysFilterDto) {
    const data = await this.reportsService.getDriverDelays(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.COMPANY_PERFORMANCE)
  @ApiOperation({ summary: 'PRD 5.5 Report 3: Corporate Company Volume & On-time Fulfillment' })
  @ApiResponse({ status: 200, description: 'Company performance and order success report retrieved' })
  async getCompanyPerformance(@Query() filter: CompanyPerformanceFilterDto) {
    const data = await this.reportsService.getCompanyPerformance(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.DRIVER_PAYOUTS)
  @ApiOperation({ summary: 'PRD 5.5 Report 4: Driver Payouts, Earnings and Wallet Credits' })
  @ApiResponse({ status: 200, description: 'Driver payouts report retrieved successfully' })
  async getDriverPayouts(@Query() filter: DriverPayoutsFilterDto) {
    const data = await this.reportsService.getDriverPayouts(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.TRIPS)
  @ApiOperation({ summary: 'PRD 5.5 Report 5: Trip Analytics Filterable by Live / Daily / Monthly' })
  @ApiResponse({ status: 200, description: 'Trip operational report retrieved successfully' })
  async getTripReport(@Query() filter: TripsReportFilterDto) {
    const data = await this.reportsService.getTripReport(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.ORDERS)
  @ApiOperation({ summary: 'PRD 5.5 Report 6: Order Lifecycle, Channel Source and Outcomes' })
  @ApiResponse({ status: 200, description: 'Order report retrieved successfully' })
  async getOrderReport(@Query() filter: OrdersReportFilterDto) {
    const data = await this.reportsService.getOrderReport(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(REPORTS_ROUTES.DRIVER_WORK)
  @ApiOperation({ summary: 'PRD 5.5 Report 7: Driver Staff Activity, Hours Online and Completed Fares' })
  @ApiResponse({ status: 200, description: 'Driver staff work report retrieved successfully' })
  async getDriverWork(@Query() filter: DriverWorkFilterDto) {
    const data = await this.reportsService.getDriverWork(filter);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
