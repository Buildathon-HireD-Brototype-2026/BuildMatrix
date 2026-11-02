import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { ResponseUtil } from '../utils/response.util';
import { MESSAGES } from '../constants/messages';
import { AuditService } from './audit.service';
import { AUDIT_ROUTES } from './routes/audit.routes';
import { QueryAuditLogsDto } from './audit.dto';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller([AUDIT_ROUTES.ROOT, AUDIT_ROUTES.ROOT_ALIAS])
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Query persistent audit trail',
    description: 'Retrieve immutable audit log records for administrative adjustments and compliance reviews.',
  })
  @ApiResponse({ status: 200, description: 'Audit log entries retrieved successfully' })
  async getAuditLogs(@Query() query: QueryAuditLogsDto) {
    const data = await this.auditService.getLogs(query);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  @Get(AUDIT_ROUTES.BY_ENTITY)
  @ApiOperation({
    summary: 'Retrieve audit logs for a specific entity',
    description: 'Returns chronological history of changes for a specific company, trip, statement, invoice, or driver.',
  })
  @ApiParam({ name: 'entityType', description: 'Entity type (e.g. company, trip, statement, invoice)', example: 'trip' })
  @ApiParam({ name: 'entityId', description: 'ID of the entity', example: 101 })
  @ApiResponse({ status: 200, description: 'Entity audit logs retrieved successfully' })
  async getLogsForEntity(
    @Param('entityType') entityType: string,
    @Param('entityId', ParseIntPipe) entityId: number,
  ) {
    const data = await this.auditService.getLogsForEntity(entityType, entityId);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }
}
