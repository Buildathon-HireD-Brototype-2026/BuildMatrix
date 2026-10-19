import { Controller, Get, Post, Param, Body, UseGuards, ParseIntPipe, Req } from '@nestjs/common';
import { InvoicesService } from '../service/invoices.service';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { INVOICES_ROUTES } from '../routes/invoices.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([INVOICES_ROUTES.ROOT, INVOICES_ROUTES.ADMIN_ROOT, 'company/statements'])
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  async getAllStatements(@Req() req: any) {
    if (req.user?.role === 'partner' && req.user?.company_id) {
      const data = await this.invoicesService.getCompanyStatements(Number(req.user.company_id));
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }
    const data = await this.invoicesService.getAllStatements();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get('company')
  async getMyCompanyStatements(@Req() req: any) {
    const companyId = req.user?.company_id;
    if (!companyId) {
      const data = await this.invoicesService.getAllStatements();
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }
    const data = await this.invoicesService.getCompanyStatements(Number(companyId));
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get('company/:companyId')
  async getCompanyStatements(@Param('companyId', ParseIntPipe) companyId: number) {
    const data = await this.invoicesService.getCompanyStatements(companyId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(':id/details')
  async getStatementDetails(@Param('id', ParseIntPipe) id: number) {
    const data = await this.invoicesService.getStatementDetails(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post('consolidate')
  async consolidateStatements(
    @Body() body: { company_id?: number; month?: number; year?: number },
    @Req() req: any,
  ) {
    const now = new Date();
    const month = body.month || now.getMonth() + 1;
    const year = body.year || now.getFullYear();
    const targetCompanyId = req.user?.role === 'partner' && req.user?.company_id
      ? Number(req.user.company_id)
      : (body.company_id ? Number(body.company_id) : 1);

    const data = await this.invoicesService.consolidateStatement(targetCompanyId, month, year);
    return {
      message: `Month-end statement consolidated successfully for ${month}/${year}`,
      data,
    };
  }

  @Get(INVOICES_ROUTES.BY_ID)
  async getStatementById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.invoicesService.getStatementById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post(INVOICES_ROUTES.GENERATE)
  async generateInvoice(@Body() dto: GenerateInvoiceDto) {
    const data = await this.invoicesService.generateInvoice(dto);
    return {
      message: MESSAGES.INVOICES.GENERATED,
      data,
    };
  }

  @Post(INVOICES_ROUTES.VERIFY)
  async verifyInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
    @Body() dto: VerifyInvoiceDto,
  ) {
    const adminUserId = req.user?.sub || req.user?.id || 1;
    const data = await this.invoicesService.verifyInvoice(id, adminUserId, dto);
    const msg = data.statement.status === 'verified'
      ? MESSAGES.INVOICES.SECOND_VERIFICATION_COMPLETE
      : MESSAGES.INVOICES.FIRST_VERIFICATION_COMPLETE;

    return {
      message: msg,
      data,
    };
  }
}
