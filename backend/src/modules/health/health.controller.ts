import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse as SwaggerApiResponse } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Health check endpoint (GET /api/v1/health)' })
  @SwaggerApiResponse({
    status: HttpStatus.OK,
    description: 'API is running and healthy',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'HireD API is running' },
        data: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'ok' },
            uptime: { type: 'number', example: 12.34 },
            timestamp: { type: 'string', example: '2026-10-07T09:30:00.000Z' },
            environment: { type: 'string', example: 'development' },
          },
        },
      },
    },
  })
  getHealth() {
    return {
      success: true,
      message: 'HireD API is running',
      data: {
        status: 'ok',
        uptime: Number(process.uptime().toFixed(2)),
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
      },
    };
  }
}
