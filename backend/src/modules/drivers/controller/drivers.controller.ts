import { Controller, Get, Post, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { DriversService } from '../service/drivers.service';
import { CreateDriverProfileDto, UploadDocumentDto } from '../validation/drivers.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { DRIVERS_ROUTES } from '../routes/drivers.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller(DRIVERS_ROUTES.ROOT)
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get()
  async getAllDrivers() {
    const data = await this.driversService.getAllDrivers();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(DRIVERS_ROUTES.BY_ID)
  async getDriverById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.getDriverById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  async createDriver(@Body() dto: CreateDriverProfileDto) {
    const data = await this.driversService.createDriver(dto);
    return {
      message: MESSAGES.DRIVERS.ONBOARDED,
      data,
    };
  }

  @Post(DRIVERS_ROUTES.DOCUMENTS)
  async uploadDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UploadDocumentDto,
  ) {
    const data = await this.driversService.uploadDocument(id, dto);
    return {
      message: MESSAGES.DRIVERS.DOCUMENTS_UPLOADED,
      data,
    };
  }

  @Get(DRIVERS_ROUTES.DOCUMENTS)
  async getDriverDocuments(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.getDriverDocuments(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
