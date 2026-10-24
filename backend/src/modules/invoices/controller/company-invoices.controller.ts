import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { INVOICES_ROUTES } from '../routes/invoices.routes';
import { InvoicesService } from '../service/invoices.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(INVOICES_ROUTES.COMPANY_INVOICES)
export class CompanyInvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  async getInvoices(@Req() req: any) {
    const data = await this.invoicesService.getCompanyInvoices(req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(':invoiceId')
  async getInvoice(@Param('invoiceId') invoiceId: string, @Req() req: any) {
    const data = await this.invoicesService.getCompanyInvoice(invoiceId, req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }
}
