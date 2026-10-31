import { Controller, Get, Post, Param, Body, Query, Res, UseGuards, ParseIntPipe, Req } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { InvoicesService } from '../service/invoices.service';
import { GenerateInvoiceDto, VerifyInvoiceDto, VerifyPaymentDto } from '../validation/invoices.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { MESSAGES } from '../../../shared/constants/messages';
import { INVOICES_ROUTES } from '../routes/invoices.routes';

@ApiTags('Invoices & Statements')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([
  INVOICES_ROUTES.ROOT,
  INVOICES_ROUTES.ADMIN_ROOT,
  INVOICES_ROUTES.ADMIN_STATEMENTS,
  INVOICES_ROUTES.STATEMENTS,
])
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'List all billing statements (admin sees all corporate clients, partner sees own)' })
  @ApiResponse({ status: 200, description: 'Statements retrieved successfully' })
  async getAllStatements(@Req() req: any) {
    if (req.user?.role === 'partner' && req.user?.company_id) {
      const data = await this.invoicesService.getCompanyStatements(Number(req.user.company_id), true);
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
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Get statements for the authenticated company account' })
  @ApiResponse({ status: 200, description: 'Company statements retrieved successfully' })
  async getMyCompanyStatements(@Req() req: any) {
    const companyId = req.user?.company_id;
    if (!companyId) {
      const data = await this.invoicesService.getAllStatements();
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }
    const isPartner = req.user?.role === 'partner';
    const data = await this.invoicesService.getCompanyStatements(Number(companyId), isPartner);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get('company/:companyId')
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Get statements for a specific corporate company ID (admin)' })
  @ApiParam({ name: 'companyId', description: 'Numeric Company ID', example: 5 })
  @ApiResponse({ status: 200, description: 'Company statements retrieved successfully' })
  async getCompanyStatements(
    @Param('companyId', ParseIntPipe) companyId: number,
    @Req() req: any,
  ) {
    const isPartner = req.user?.role === 'partner';
    const targetCompanyId = isPartner ? Number(req.user.company_id) : companyId;
    const data = await this.invoicesService.getCompanyStatements(targetCompanyId, isPartner);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(['tax-invoices', 'tax-invoices/all'])
  @Roles('admin')
  @ApiOperation({ summary: 'List dedicated GST Tax Invoices across all companies (admin)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by invoice status (unpaid, pending, paid, overdue)' })
  @ApiQuery({ name: 'search', required: false, description: 'Search by invoice number or company name' })
  @ApiResponse({ status: 200, description: 'Tax invoices retrieved successfully' })
  async getTaxInvoices(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const data = await this.invoicesService.getAllTaxInvoices({ status, search });
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get('tax-invoices/:invoiceId/receipt')
  @Roles('admin')
  @ApiOperation({ summary: 'Download payment confirmation receipt for a tax invoice (admin)' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID or number', example: 'INV-2026-001' })
  @ApiResponse({ status: 200, description: 'Receipt file stream' })
  async downloadTaxInvoiceReceipt(
    @Param('invoiceId') invoiceId: string,
    @Res() res: Response,
  ) {
    const { filePath, mimeType, originalFilename } =
      await this.invoicesService.getPaymentReceiptFileForAdmin(invoiceId);

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${originalFilename}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(filePath);
  }

  @Get('tax-invoices/:invoiceId')
  @Roles('admin')
  @ApiOperation({ summary: 'Get details for a specific GST Tax Invoice (admin)' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID or number', example: 'INV-2026-001' })
  @ApiResponse({ status: 200, description: 'Tax invoice details retrieved successfully' })
  async getTaxInvoice(@Param('invoiceId') invoiceId: string, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const data = await this.invoicesService.getTaxInvoiceById(invoiceId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post(['tax-invoices/:invoiceId/verify-payment', ':invoiceId/verify-payment'])
  @Roles('admin')
  @ApiOperation({ summary: 'Admin approve or reject partner bank transfer payment proof' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID or number', example: 'INV-2026-001' })
  @ApiResponse({ status: 200, description: 'Payment verification decision processed' })
  async verifyInvoicePayment(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: VerifyPaymentDto,
    @Req() req: any,
  ) {
    const adminUserId = req.user?.sub || req.user?.id || 1;
    const data = await this.invoicesService.verifyInvoicePayment(invoiceId, adminUserId, dto);
    const msg = dto.action === 'approve'
      ? 'Invoice payment verified and marked as paid'
      : 'Invoice payment proof rejected';
    return {
      message: msg,
      data,
    };
  }

  @Get([':statementId/verification', ':id/verification'])
  @Roles('admin')
  @ApiOperation({ summary: 'Get dual-admin statement verification status and approvals audit' })
  @ApiParam({ name: 'statementId', description: 'Statement ID', example: '12' })
  @ApiResponse({ status: 200, description: 'Verification audit state retrieved successfully' })
  async getVerificationDetails(
    @Param('statementId') paramStatementId: string,
    @Param('id') paramId: string,
    @Req() req: any,
  ) {
    const targetId = Number(paramStatementId || paramId);
    const currentAdminId = req.user?.sub || req.user?.id || 1;
    const data = await this.invoicesService.getVerificationDetails(targetId, currentAdminId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(':id/details')
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Get detailed statement calculations and financial breakdowns' })
  @ApiParam({ name: 'id', description: 'Statement ID', example: 12 })
  @ApiResponse({ status: 200, description: 'Statement financial details retrieved' })
  async getStatementDetails(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    const data = await this.invoicesService.getStatementDetails(id, req.user);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post('consolidate')
  @Roles('admin')
  @ApiOperation({ summary: 'Consolidate unbilled periodic statements into a formalized invoice (admin)' })
  @ApiResponse({ status: 201, description: 'Statements consolidated into invoice successfully' })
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
    const adminUserId = req.user?.sub || req.user?.id || 1;

    const data = await this.invoicesService.consolidateStatement(targetCompanyId, month, year, adminUserId);
    return {
      message: `Month-end statement consolidated successfully for ${month}/${year}`,
      data,
    };
  }

  @Get(INVOICES_ROUTES.BY_ID)
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Get statement overview by numeric ID' })
  @ApiParam({ name: 'id', description: 'Statement ID', example: 12 })
  @ApiResponse({ status: 200, description: 'Statement overview retrieved successfully' })
  async getStatementById(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    if (req.user?.role === 'partner') {
      const data = await this.invoicesService.getCompanyStatement(id, req.user?.company_id);
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }
    const data = await this.invoicesService.getStatementById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post(INVOICES_ROUTES.GENERATE)
  @Roles('admin')
  @ApiOperation({ summary: 'Generate a periodic statement for a company month and year (admin)' })
  @ApiResponse({ status: 201, description: 'Statement generated successfully' })
  async generateInvoice(@Body() dto: GenerateInvoiceDto, @Req() req: any) {
    const adminUserId = req.user?.sub || req.user?.id || 1;
    const data = await this.invoicesService.generateInvoice({
      ...dto,
      created_by: dto.created_by || adminUserId,
    });
    return {
      message: MESSAGES.INVOICES.GENERATED,
      data,
    };
  }

  @Post([':statementId/verify', ':id/verify'])
  @Roles('admin')
  @ApiOperation({ summary: 'Admin dual-verification approval or rejection for billing statement' })
  @ApiParam({ name: 'statementId', description: 'Statement ID', example: '12' })
  @ApiResponse({ status: 200, description: 'Verification recorded successfully' })
  async verifyInvoice(
    @Param('statementId') paramStatementId: string,
    @Param('id') paramId: string,
    @Req() req: any,
    @Body() dto: VerifyInvoiceDto,
  ) {
    const targetId = Number(paramStatementId || paramId);
    const adminUserId = req.user?.sub || req.user?.id || 1;
    const data = await this.invoicesService.verifyInvoice(targetId, adminUserId, dto);
    const msg = data.statement.status === 'verified'
      ? MESSAGES.INVOICES.SECOND_VERIFICATION_COMPLETE
      : dto.status === 'rejected'
      ? 'Statement verification rejected'
      : MESSAGES.INVOICES.FIRST_VERIFICATION_COMPLETE;

    return {
      message: msg,
      data,
    };
  }

  @Post([':statementId/publish', ':id/publish'])
  @Roles('admin')
  @ApiOperation({ summary: 'Publish verified statement to partner portal (admin)' })
  @ApiParam({ name: 'statementId', description: 'Statement ID', example: '12' })
  @ApiResponse({ status: 200, description: 'Statement published successfully' })
  async publishStatement(
    @Param('statementId') paramStatementId: string,
    @Param('id') paramId: string,
    @Req() req: any,
  ) {
    const targetId = Number(paramStatementId || paramId);
    const adminUserId = req.user?.sub || req.user?.id || 1;
    const data = await this.invoicesService.publishStatement(targetId, adminUserId);
    return ResponseUtil.success(data, 'Statement published successfully to partner portal.');
  }

}
