import { Controller, Get, Param, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { PayrollService } from '../service/payroll.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES } from '../../../shared/constants/messages';
import { PAYROLL_ROUTES } from '../routes/payroll.routes';

@ApiTags('Payroll')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller([PAYROLL_ROUTES.ROOT, PAYROLL_ROUTES.ADMIN_ROOT])
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get()
  @ApiOperation({ summary: 'List all payroll settlement records (admin)' })
  @ApiResponse({ status: 200, description: 'Payroll records retrieved successfully' })
  async getAllPayrollRecords() {
    const data = await this.payrollService.getAllPayrollRecords();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(PAYROLL_ROUTES.TRIP_RECORD)
  @ApiOperation({ summary: 'Calculate driver earnings & revenue split for a trip (admin)' })
  @ApiParam({ name: 'tripId', description: 'Numeric Trip ID', example: 201 })
  @ApiResponse({ status: 200, description: 'Trip payroll breakdown calculated' })
  async getPayrollByTrip(@Param('tripId', ParseIntPipe) tripId: number) {
    const data = await this.payrollService.getPayrollByTrip(tripId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(PAYROLL_ROUTES.DRIVER_RECORDS)
  @ApiOperation({ summary: 'Get aggregate payroll history for a driver (admin)' })
  @ApiParam({ name: 'driverId', description: 'Numeric Driver ID', example: 14 })
  @ApiResponse({ status: 200, description: 'Driver payroll history retrieved' })
  async getDriverPayroll(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.payrollService.getDriverPayroll(driverId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(PAYROLL_ROUTES.BY_ID)
  @ApiOperation({ summary: 'Get payroll settlement record by numeric ID (admin)' })
  @ApiParam({ name: 'id', description: 'Numeric Payroll ID', example: 101 })
  @ApiResponse({ status: 200, description: 'Payroll record details retrieved' })
  async getPayrollById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.payrollService.getPayrollById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
