import { Controller, Get, Post, Patch, Param, Body, UseGuards, Req, NotFoundException } from '@nestjs/common';
import { TripsService } from '../service/trips.service';
import { CreateTripDto, AssignDriverDto, StartTripDto, CloseTripDto } from '../validation/trips.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { TRIPS_ROUTES } from '../routes/trips.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([TRIPS_ROUTES.ROOT, TRIPS_ROUTES.ADMIN_ROOT, TRIPS_ROUTES.DRIVER_ROOT, 'company/trips'])
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  async getAllTrips(@Req() req: any) {
    if (req?.user?.role === 'driver') {
      const driverId = req.user.driver_id || req.user.id;
      const data = await this.tripsService.getDriverTrips(driverId);
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }

    if (req?.user?.role === 'partner' && req?.user?.company_id) {
      const data = await this.tripsService.getCompanyTrips(req.user.company_id);
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }

    const data = await this.tripsService.getAllTrips();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(TRIPS_ROUTES.BY_ID)
  async getTripById(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripById(id);
    if (req?.user?.role === 'partner' && req?.user?.company_id) {
      if (data.company_id && Number(data.company_id) !== Number(req.user.company_id)) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: 'Trip not found.',
        });
      }
    }
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  async createTrip(@Body() dto: CreateTripDto) {
    const data = await this.tripsService.createTrip(dto);
    return {
      message: MESSAGES.TRIPS.CREATED,
      data,
    };
  }

  @Patch(TRIPS_ROUTES.ASSIGN)
  async assignDriver(
    @Param('id') id: string,
    @Body() dto: AssignDriverDto,
  ) {
    const data = await this.tripsService.assignDriver(id, dto);
    return {
      message: 'Driver assigned successfully',
      data,
    };
  }

  @Post(TRIPS_ROUTES.START)
  async startTrip(
    @Param('id') id: string,
    @Body() dto: StartTripDto,
  ) {
    const data = await this.tripsService.startTrip(id, dto);
    return {
      message: MESSAGES.TRIPS.STARTED,
      data,
    };
  }

  @Post(TRIPS_ROUTES.CLOSE)
  async closeTrip(
    @Param('id') id: string,
    @Body() dto: CloseTripDto,
  ) {
    const data = await this.tripsService.closeTrip(id, dto);
    return {
      message: MESSAGES.TRIPS.CLOSED_SUCCESSFULLY,
      data,
    };
  }

  @Patch(':id/cancel')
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
