import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { TRIPS_ROUTES } from '../routes/trips.routes';
import { TripsService } from '../service/trips.service';

@ApiTags('Company Trips')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(TRIPS_ROUTES.COMPANY_ROOT)
export class CompanyTripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  @ApiOperation({ summary: 'List all transit trips for the authenticated company (partner)' })
  @ApiResponse({ status: 200, description: 'Company trips retrieved successfully' })
  async getTrips(@Req() req: any) {
    const data = await this.tripsService.getCompanyTrips(req.user.company_id);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }

  @Get(TRIPS_ROUTES.BY_ID)
  @ApiOperation({ summary: 'Get details for a specific company trip (partner)' })
  @ApiParam({ name: 'id', description: 'Trip ID or Reference Code', example: 'TRP-101' })
  @ApiResponse({ status: 200, description: 'Trip details retrieved successfully' })
  async getTrip(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripById(id, req.user);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }

  @Get(TRIPS_ROUTES.REPORT)
  @ApiOperation({ summary: 'Generate transit execution report for a company trip (partner)' })
  @ApiParam({ name: 'id', description: 'Trip ID or Reference Code', example: 'TRP-101' })
  @ApiResponse({ status: 200, description: 'Trip report generated successfully' })
  async getReport(@Param('id') id: string, @Req() req: any) {
    const data = await this.tripsService.getTripReport(id, req.user);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }
}
