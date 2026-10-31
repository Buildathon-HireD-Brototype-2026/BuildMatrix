import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { INVOICES_ROUTES } from '../routes/invoices.routes';
import { InvoicesService } from '../service/invoices.service';

@ApiTags('Company Statements')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(INVOICES_ROUTES.COMPANY_STATEMENTS)
export class CompanyStatementsController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List published billing statements for authenticated company (partner)' })
  @ApiResponse({ status: 200, description: 'Company statements retrieved successfully' })
  async getStatements(@Req() req: any) {
    const data = await this.invoicesService.getCompanyStatements(req.user?.company_id, true);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(INVOICES_ROUTES.STATEMENT_BY_ID)
  @ApiOperation({ summary: 'Get details for a specific billing statement (partner)' })
  @ApiParam({ name: 'statementId', description: 'Statement ID', example: '12' })
  @ApiResponse({ status: 200, description: 'Statement details retrieved successfully' })
  async getStatement(@Param('statementId') statementId: string, @Req() req: any) {
    const data = await this.invoicesService.getCompanyStatement(statementId, req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(INVOICES_ROUTES.TRIPS)
  @ApiOperation({ summary: 'List all completed transit trips itemized in a billing statement (partner)' })
  @ApiParam({ name: 'statementId', description: 'Statement ID', example: '12' })
  @ApiResponse({ status: 200, description: 'Itemized trips in statement retrieved successfully' })
  async getStatementTrips(@Param('statementId') statementId: string, @Req() req: any) {
    const data = await this.invoicesService.getCompanyStatementTrips(statementId, req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
