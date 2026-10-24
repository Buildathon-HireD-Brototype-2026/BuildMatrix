import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { INVOICES_ROUTES } from '../routes/invoices.routes';
import { InvoicesService } from '../service/invoices.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(INVOICES_ROUTES.COMPANY_STATEMENTS)
export class CompanyStatementsController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  async getStatements(@Req() req: any) {
    const data = await this.invoicesService.getCompanyStatements(req.user?.company_id, true);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(':statementId')
  async getStatement(@Param('statementId') statementId: string, @Req() req: any) {
    const data = await this.invoicesService.getCompanyStatement(statementId, req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(INVOICES_ROUTES.TRIPS)
  async getStatementTrips(@Param('statementId') statementId: string, @Req() req: any) {
    const data = await this.invoicesService.getCompanyStatementTrips(statementId, req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
