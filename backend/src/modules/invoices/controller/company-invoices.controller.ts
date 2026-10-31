import * as path from 'path';
import * as crypto from 'crypto';
import { Response } from 'express';
import { diskStorage } from 'multer';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiConsumes, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { INVOICES_ROUTES } from '../routes/invoices.routes';
import { InvoicesService } from '../service/invoices.service';
import { SubmitPaymentProofDto } from '../validation/invoices.dto';
import { MAX_FILE_SIZE } from '../../../config/upload.config';
import { isDangerousExtension } from '../../../shared/utils/file-validation.util';

const receiptUploadOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const tmpDir = path.resolve(process.cwd(), 'uploads', 'tmp');
      const fs = require('fs');
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      cb(null, tmpDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (_req: any, file: any, cb: any) => {
    if (isDangerousExtension(file.originalname)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.DANGEROUS_FILE,
          message: 'This file extension is blocked for security reasons.',
        }),
        false,
      );
    }
    cb(null, true);
  },
};

@ApiTags('Company Invoices')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(INVOICES_ROUTES.COMPANY_INVOICES)
export class CompanyInvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List all corporate invoices for authenticated company (partner)' })
  @ApiResponse({ status: 200, description: 'Company invoices retrieved successfully' })
  async getInvoices(@Req() req: any) {
    const data = await this.invoicesService.getCompanyInvoices(req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(INVOICES_ROUTES.INVOICE_BY_ID)
  @ApiOperation({ summary: 'Get details for a specific corporate invoice (partner)' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID or number', example: 'INV-2026-001' })
  @ApiResponse({ status: 200, description: 'Invoice details retrieved successfully' })
  async getInvoice(@Param('invoiceId') invoiceId: string, @Req() req: any, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const data = await this.invoicesService.getCompanyInvoice(invoiceId, req.user?.company_id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post(INVOICES_ROUTES.INVOICE_PAYMENT)
  @ApiOperation({ summary: 'Submit bank transfer payment proof / UTR receipt for an invoice (partner)' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID or number', example: 'INV-2026-001' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({ status: 201, description: 'Payment proof submitted successfully' })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'receipt', maxCount: 1 },
        { name: 'file', maxCount: 1 },
      ],
      receiptUploadOptions,
    ),
  )
  async submitPaymentProof(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: SubmitPaymentProofDto,
    @UploadedFiles() files: { receipt?: Express.Multer.File[]; file?: Express.Multer.File[] },
    @Req() req: any,
  ) {
    const uploadedFile = files?.receipt?.[0] || files?.file?.[0];
    const data = await this.invoicesService.recordPaymentSubmission(
      invoiceId,
      req.user?.company_id,
      dto,
      uploadedFile,
    );
    return {
      message: 'Payment proof submitted successfully',
      data,
    };
  }

  @Get(INVOICES_ROUTES.INVOICE_RECEIPT)
  @ApiOperation({ summary: 'Download payment receipt voucher for an invoice (partner)' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID or number', example: 'INV-2026-001' })
  @ApiResponse({ status: 200, description: 'Receipt file stream' })
  async downloadReceipt(
    @Param('invoiceId') invoiceId: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const { filePath, mimeType, originalFilename } =
      await this.invoicesService.getPaymentReceiptFile(invoiceId, req.user?.company_id);

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${originalFilename}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(filePath);
  }
}
