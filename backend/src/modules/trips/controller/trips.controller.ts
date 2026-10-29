import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards, Req, BadRequestException } from '@nestjs/common';
import { TripsService } from '../service/trips.service';
import { CreateTripDto, AssignDriverDto, UpdateTripAmountDto, UpdateTripEtaDto, StartTripDto, CloseTripDto } from '../validation/trips.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { TRIPS_ROUTES } from '../routes/trips.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'manager', 'driver', 'partner')
@Controller([TRIPS_ROUTES.ROOT, TRIPS_ROUTES.ADMIN_ROOT, TRIPS_ROUTES.DRIVER_ROOT])
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  async getAllTrips(@Req() req: any, @Query('status') status?: string) {
    if (req?.user?.role === 'driver') {
      const data = await this.tripsService.getDriverTrips(req.user.id);
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }

    if (req?.user?.role === 'partner') {
      const data = await this.tripsService.getCompanyTrips(req.user.company_id);
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }

    const data = await this.tripsService.getAllTrips(status);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(TRIPS_ROUTES.BY_ID)
  async getTripById(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripById(id, req?.user);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(TRIPS_ROUTES.REPORT)
  async getTripReport(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripReport(id, req?.user);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  @Roles('admin', 'manager')
  async createTrip(@Body() dto: CreateTripDto) {
    const data = await this.tripsService.createTrip(dto);
    return {
      message: MESSAGES.TRIPS.CREATED,
      data,
    };
  }

  @Patch(TRIPS_ROUTES.ASSIGN)
  @Roles('admin', 'manager')
  async assignDriver(
    @Param('id') id: string,
    @Body() dto: AssignDriverDto,
    @Req() req?: any,
  ) {
    const data = req?.user
      ? await this.tripsService.assignDriver(id, dto, req.user)
      : await this.tripsService.assignDriver(id, dto);
    return {
      message: 'Driver assigned successfully',
      data,
    };
  }

  @Patch(TRIPS_ROUTES.AMOUNT)
  @Roles('admin', 'manager')
  async updateTripAmount(
    @Param('id') id: string,
    @Body() dto: UpdateTripAmountDto,
    @Req() req: any,
  ) {
    const data = await this.tripsService.updateTripAmount(id, dto, req?.user);
    return {
      message: MESSAGES.TRIPS.AMOUNT_UPDATED,
      data,
    };
  }

  @Patch(TRIPS_ROUTES.ETA)
  @Roles('admin', 'manager')
  async overrideTripEta(
    @Param('id') id: string,
    @Body() dto: UpdateTripEtaDto,
    @Req() req: any,
  ) {
    const data = await this.tripsService.updateTripEta(id, dto, req?.user);
    return ResponseUtil.success(data, MESSAGES.TRIPS.ETA_UPDATED);
  }

  @Patch(TRIPS_ROUTES.BY_ID)
  @Roles('admin', 'manager')
  async updateTrip(
    @Param('id') id: string,
    @Body() dto: any,
    @Req() req: any,
  ) {
    if ((dto.eta !== undefined || dto.estimated_duration_minutes !== undefined) && dto.trip_amount === undefined) {
      const data = await this.tripsService.updateTripEta(id, dto, req?.user);
      return ResponseUtil.success(data, MESSAGES.TRIPS.ETA_UPDATED);
    }
    const data = await this.tripsService.updateTripAmount(id, dto, req?.user);
    return {
      message: MESSAGES.TRIPS.AMOUNT_UPDATED,
      data,
    };
  }

  @Post(TRIPS_ROUTES.START)
  @Roles('admin', 'manager', 'driver')
  async startTrip(
    @Param('id') id: string,
    @Body() dto: StartTripDto,
    @Req() req: any,
  ) {
    const data = await this.tripsService.startTrip(id, dto, req?.user);
    return {
      message: MESSAGES.TRIPS.STARTED,
      data,
    };
  }

  @Post(TRIPS_ROUTES.SELFIE)
  @Roles('admin', 'manager', 'driver')
  async uploadTripSelfie(
    @Param('id') id: string,
    @Body() dto: { selfie_url?: string; start_selfie_url?: string },
    @Req() req: any,
  ) {
    const url = dto?.selfie_url || dto?.start_selfie_url;
    if (!url) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Pre-trip selfie URL is required.',
      });
    }
    const data = await this.tripsService.uploadStartSelfie(id, url, req?.user);
    return {
      message: 'Pre-trip selfie uploaded successfully',
      data,
    };
  }

  @Post(TRIPS_ROUTES.CLOSE)
  @Roles('admin', 'manager', 'driver')
  async closeTrip(
    @Param('id') id: string,
    @Body() dto: CloseTripDto,
    @Req() req: any,
  ) {
    const data = await this.tripsService.closeTrip(id, dto, req?.user);
    return {
      message: MESSAGES.TRIPS.CLOSED_SUCCESSFULLY,
      data,
    };
  }

  @Post(':id/expenses')
  @Roles('admin', 'manager', 'driver')
  async addTripExpense(
    @Param('id') id: string,
    @Body() dto: { expense_type: 'toll' | 'parking' | 'fuel' | 'other'; amount: number; description?: string; receipt_url?: string },
    @Req() req: any,
  ) {
    if (!dto.amount || Number(dto.amount) <= 0) {
      throw new BadRequestException('Expense amount must be greater than zero.');
    }
    if (!dto.expense_type) {
      throw new BadRequestException('Expense category is required (toll, parking, fuel, or other).');
    }
    if (!dto.receipt_url || !String(dto.receipt_url).trim()) {
      throw new BadRequestException('A bill or receipt document proof is required for expense reimbursement.');
    }
    const data = await this.tripsService.addTripExpense(id, dto, req?.user);
    return {
      message: 'Trip expense recorded successfully',
      data,
    };
  }

  @Patch(':id/cancel')
  @Roles('admin', 'manager')
  async cancelTrip(
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    const data = await this.tripsService.cancelTrip(id, body?.reason);
    return {
      message: 'Trip cancelled successfully',
      data,
    };
  }
}
