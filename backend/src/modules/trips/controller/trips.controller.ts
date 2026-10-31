import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards, Req, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiBody } from '@nestjs/swagger';
import { TripsService } from '../service/trips.service';
import {
  CreateTripDto,
  AssignDriverDto,
  UpdateTripAmountDto,
  UpdateTripEtaDto,
  StartTripDto,
  CloseTripDto,
  TripSelfieDto,
  LogTripExpenseDto,
  CancelTripDto,
} from '../validation/trips.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { TRIPS_ROUTES } from '../routes/trips.routes';

@ApiTags('Trips')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'driver', 'partner')
@Controller([TRIPS_ROUTES.ROOT, TRIPS_ROUTES.ADMIN_ROOT, TRIPS_ROUTES.DRIVER_ROOT])
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  @ApiOperation({ summary: 'List trips (scoped by role: driver gets personal dispatches, partner gets company trips, admin gets all)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by trip status (assigned, started, in_transit, closed, cancelled)' })
  @ApiResponse({ status: 200, description: 'Trips retrieved successfully' })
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
  @ApiOperation({ summary: 'Get trip details and milestones by ID' })
  @ApiParam({ name: 'id', description: 'Numeric Trip ID or Reference Code', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip details retrieved successfully' })
  async getTripById(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripById(id, req?.user);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(TRIPS_ROUTES.REPORT)
  @ApiOperation({ summary: 'Generate detailed transit execution and fare report for a trip' })
  @ApiParam({ name: 'id', description: 'Numeric Trip ID or Reference Code', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip report generated successfully' })
  async getTripReport(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripReport(id, req?.user);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  @Roles('admin')
  @ApiOperation({ summary: 'Manually create an active trip record (admin)' })
  @ApiResponse({ status: 201, description: 'Trip record created successfully' })
  async createTrip(@Body() dto: CreateTripDto) {
    const data = await this.tripsService.createTrip(dto);
    return {
      message: MESSAGES.TRIPS.CREATED,
      data,
    };
  }

  @Patch(TRIPS_ROUTES.ASSIGN)
  @Roles('admin')
  @ApiOperation({ summary: 'Assign or reassign commercial driver to a trip (admin)' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Driver assigned to trip successfully' })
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
  @Roles('admin')
  @ApiOperation({ summary: 'Update trip billing fare amount before closure (admin)' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip billing amount updated successfully' })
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
  @Roles('admin')
  @ApiOperation({ summary: 'Dispatcher manual override for trip ETA and estimated transit duration' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip ETA updated successfully' })
  async overrideTripEta(
    @Param('id') id: string,
    @Body() dto: UpdateTripEtaDto,
    @Req() req: any,
  ) {
    const data = await this.tripsService.updateTripEta(id, dto, req?.user);
    return ResponseUtil.success(data, MESSAGES.TRIPS.ETA_UPDATED);
  }

  @Patch(TRIPS_ROUTES.BY_ID)
  @Roles('admin')
  @ApiOperation({ summary: 'Update trip general properties (amount, notes, or ETA) (admin)' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiBody({ type: UpdateTripAmountDto, description: 'Trip amount, notes, or ETA update payload' })
  @ApiResponse({ status: 200, description: 'Trip updated successfully' })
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
  @Roles('admin', 'driver')
  @ApiOperation({ summary: 'Start transit for a trip; captures start odometer or biometric selfie' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip transitioned to started/in_transit' })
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
  @Roles('admin', 'driver')
  @ApiOperation({ summary: 'Upload driver verification selfie during transit' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Selfie uploaded successfully' })
  async uploadTripSelfie(
    @Param('id') id: string,
    @Body() dto: TripSelfieDto,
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
  @Roles('admin', 'driver')
  @ApiOperation({ summary: 'Close trip using passenger verification OTP; triggers automatic settlement calculations' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip successfully closed' })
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

  @Post(TRIPS_ROUTES.EXPENSES)
  @Roles('admin', 'driver')
  @ApiOperation({ summary: 'Log operational expense (toll, parking, fuel) directly against active trip' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 201, description: 'Trip expense recorded successfully' })
  async addTripExpense(
    @Param('id') id: string,
    @Body() dto: LogTripExpenseDto,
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

  @Patch(TRIPS_ROUTES.CANCEL)
  @Roles('admin')
  @ApiOperation({ summary: 'Cancel trip with audit cancellation reason (admin)' })
  @ApiParam({ name: 'id', description: 'Trip ID', example: '201' })
  @ApiResponse({ status: 200, description: 'Trip cancelled successfully' })
  async cancelTrip(
    @Param('id') id: string,
    @Body() body: CancelTripDto,
  ) {
    const data = await this.tripsService.cancelTrip(id, body?.reason);
    return {
      message: 'Trip cancelled successfully',
      data,
    };
  }
}
