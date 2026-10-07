import { Controller, Get, Post, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { TripsService } from '../service/trips.service';
import { CreateTripDto, CloseTripDto } from '../validation/trips.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { TRIPS_ROUTES } from '../routes/trips.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([TRIPS_ROUTES.ROOT, TRIPS_ROUTES.ADMIN_ROOT, TRIPS_ROUTES.DRIVER_ROOT])
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  async getAllTrips() {
    const data = await this.tripsService.getAllTrips();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(TRIPS_ROUTES.BY_ID)
  async getTripById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.tripsService.getTripById(id);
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

  @Post(TRIPS_ROUTES.START)
  async startTrip(@Param('id', ParseIntPipe) id: number) {
    const data = await this.tripsService.startTrip(id);
    return {
      message: MESSAGES.TRIPS.STARTED,
      data,
    };
  }

  @Post(TRIPS_ROUTES.CLOSE)
  async closeTrip(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CloseTripDto,
  ) {
    const data = await this.tripsService.closeTrip(id, dto);
    return {
      message: MESSAGES.TRIPS.CLOSED_SUCCESSFULLY,
      data,
    };
  }
}
