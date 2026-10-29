import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { TRIPS_ROUTES } from '../routes/trips.routes';
import { TripsService } from '../service/trips.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(TRIPS_ROUTES.COMPANY_ROOT)
export class CompanyTripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  async getTrips(@Req() req: any) {
    const data = await this.tripsService.getCompanyTrips(req.user.company_id);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }

  @Get(TRIPS_ROUTES.BY_ID)
  async getTrip(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripById(id, req.user);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }

  @Get(TRIPS_ROUTES.REPORT)
  async getReport(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripReport(id, req.user);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }
}
