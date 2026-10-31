import { Controller, Get, Param, UseGuards, ParseIntPipe } from '@nestjs/common';
import { PayrollService } from '../service/payroll.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES } from '../../../shared/constants/messages';
import { PAYROLL_ROUTES } from '../routes/payroll.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller([PAYROLL_ROUTES.ROOT, PAYROLL_ROUTES.ADMIN_ROOT])
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get()
  async getAllPayrollRecords() {
    const data = await this.payrollService.getAllPayrollRecords();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(PAYROLL_ROUTES.TRIP_RECORD)
  async getPayrollByTrip(@Param('tripId', ParseIntPipe) tripId: number) {
    const data = await this.payrollService.getPayrollByTrip(tripId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(PAYROLL_ROUTES.DRIVER_RECORDS)
  async getDriverPayroll(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.payrollService.getDriverPayroll(driverId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(PAYROLL_ROUTES.BY_ID)
  async getPayrollById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.payrollService.getPayrollById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
