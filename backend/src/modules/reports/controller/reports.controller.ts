import { Controller, Get, UseGuards } from '@nestjs/common';
import { ReportsService } from '../service/reports.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { REPORTS_ROUTES } from '../routes/reports.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([REPORTS_ROUTES.ROOT, REPORTS_ROUTES.ADMIN_ROOT])
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get(REPORTS_ROUTES.METRICS)
  async getDashboardMetrics() {
    const data = await this.reportsService.getDashboardMetrics();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
