import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse as SwaggerApiResponse } from '@nestjs/swagger';
import { HealthService } from '../service/health.service';
import { HEALTH_ROUTES } from '../routes/health.routes';
import { HealthResponseDto } from '../validation/health.dto';

@ApiTags('Health')
@Controller(HEALTH_ROUTES.ROOT)
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Health check endpoint (GET /api/v1/health)' })
  @SwaggerApiResponse({
    status: HttpStatus.OK,
    description: 'API is running and healthy',
    type: HealthResponseDto,
  })
  getHealth() {
    return this.healthService.getHealth();
  }
}
