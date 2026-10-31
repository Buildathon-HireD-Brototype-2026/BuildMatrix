import * as path from 'path';
import * as crypto from 'crypto';
import { Response } from 'express';
import { diskStorage } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  UseInterceptors,
  UploadedFile,
  Res,
  Req,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
  ApiParam,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';
import { CompaniesService } from '../service/companies.service';
import {
  CreateCompanyDto,
  UpdateCompanyDto,
  UpdateCompanySplitDto,
  QueryCompanyDto,
  UploadCompanyDocumentDto,
  UpdateCompanyDocumentStatusDto,
} from '../validation/companies.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { COMPANIES_ROUTES } from '../routes/companies.routes';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { MAX_FILE_SIZE, ALLOWED_MIME_TYPES } from '../../../config/upload.config';
import { isDangerousExtension, isAllowedExtension } from '../../../shared/utils/file-validation.util';

// Multer configuration: store to temp directory with safe UUID names
const multerOptions = {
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
          message: MESSAGES.DRIVERS.DANGEROUS_FILE_DETECTED,
        }),
        false,
      );
    }

    if (!isAllowedExtension(file.originalname)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
          message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
        }),
        false,
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
          message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
        }),
        false,
      );
    }

    cb(null, true);
  },
};

@ApiTags('Companies')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([COMPANIES_ROUTES.ROOT, COMPANIES_ROUTES.ADMIN_ROOT])
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  /**
   * GET /api/v1/companies or GET /api/v1/admin/companies
   * Lists all companies with optional status and search filters
   */
  @Get()
  @Roles('admin')
  @ApiOperation({ summary: 'List all companies', description: 'Returns all companies. Supports optional status and search filters.' })
  @ApiQuery({ name: 'status', required: false, enum: ['onboarding','under_review','verified','active','inactive','suspended'] })
  @ApiQuery({ name: 'search', required: false, description: 'Search by name, email, phone or contact', example: 'LogiCorp' })
  @ApiResponse({ status: 200, description: 'Companies retrieved successfully' })
  async getAllCompanies(@Query() query?: QueryCompanyDto) {
    const data = await this.companiesService.getAllCompanies(query);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * GET /api/v1/companies/:id or GET /api/v1/admin/companies/:id
   * Retrieves single company details by ID
   */
  @Get(COMPANIES_ROUTES.BY_ID)
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Get company by ID' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Company retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async getCompanyById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.getCompanyById(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * POST /api/v1/companies or POST /api/v1/admin/companies
   * Creates a new enterprise client / company
   */
  @Post()
  @Roles('admin')
  @ApiOperation({ summary: 'Create a new company', description: 'Registers a new enterprise client. driver_share_percent + company_share_percent must equal 100.' })
  @ApiBody({ type: CreateCompanyDto })
  @ApiResponse({ status: 201, description: 'Company created successfully' })
  @ApiResponse({ status: 409, description: 'Company with this email already exists' })
  async createCompany(
    @Body() dto: CreateCompanyDto,
    @Req() req?: any,
  ) {
    const adminUserId = req?.user?.sub || req?.user?.id;
    const data = adminUserId !== undefined
      ? await this.companiesService.createCompany(dto, adminUserId)
      : await this.companiesService.createCompany(dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.CREATED);
  }

  /**
   * PATCH /api/v1/companies/:id or PATCH /api/v1/admin/companies/:id
   * Updates company metadata (name, contact, phone, email, address, status, split)
   */
  @Patch(COMPANIES_ROUTES.BY_ID)
  @Roles('admin')
  @ApiOperation({ summary: 'Update company details' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiBody({ type: UpdateCompanyDto })
  @ApiResponse({ status: 200, description: 'Company updated successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async updateCompany(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanyDto,
    @Req() req?: any,
  ) {
    const adminUserId = req?.user?.sub || req?.user?.id;
    const data = adminUserId !== undefined
      ? await this.companiesService.updateCompany(id, dto, adminUserId)
      : await this.companiesService.updateCompany(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.UPDATED);
  }

  /**
   * DELETE /api/v1/companies/:id or DELETE /api/v1/admin/companies/:id
   * Soft-deletes / deactivates a company (sets status='inactive')
   */
  @Delete(COMPANIES_ROUTES.BY_ID)
  @Roles('admin')
  @ApiOperation({ summary: 'Deactivate a company', description: "Soft-deletes the company by setting status to 'inactive'." })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Company deactivated successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async deleteCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.deleteCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.DELETED);
  }

  /**
   * PATCH /api/v1/companies/:id/split or PATCH /api/v1/admin/companies/:id/split
   * Updates commission / revenue split percentages between driver & company
   */
  @Patch(COMPANIES_ROUTES.SPLIT)
  @Roles('admin')
  @ApiOperation({ summary: 'Update revenue split percentages', description: 'Both values must sum to exactly 100.' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiBody({ type: UpdateCompanySplitDto })
  @ApiResponse({ status: 200, description: 'Split updated successfully' })
  @ApiResponse({ status: 400, description: 'Percentages do not sum to 100' })
  async updateSplit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanySplitDto,
    @Req() req?: any,
  ) {
    const adminUserId = req?.user?.sub || req?.user?.id;
    const data = adminUserId !== undefined
      ? await this.companiesService.updateSplit(id, dto, adminUserId)
      : await this.companiesService.updateSplit(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SPLIT_UPDATED);
  }

  /**
   * GET /api/v1/companies/:id/documents or GET /api/v1/admin/companies/:id/documents
   * Lists all uploaded compliance documents for a company (ADM-011)
   */
  @Get(COMPANIES_ROUTES.DOCUMENTS)
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'List all documents for a company (ADM-011)' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Documents retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async getCompanyDocuments(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.getCompanyDocuments(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * POST /api/v1/companies/:id/documents or POST /api/v1/admin/companies/:id/documents
   * Uploads a compliance document for a company (ADM-012)
   */
  @Post(COMPANIES_ROUTES.DOCUMENTS)
  @Roles('admin', 'partner')
  @UseInterceptors(FileInterceptor('file', multerOptions))
  @ApiOperation({ summary: 'Upload a compliance document for a company (ADM-012)', description: 'Accepts PDF, JPG, or PNG. Max 10MB.' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Company document upload',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary', description: 'Document file (PDF, JPG, PNG)' },
        document_type: { type: 'string', description: 'Type of company document', example: 'gst_certificate' },
        expiry_date: { type: 'string', format: 'date', description: 'Document expiry date (optional)', example: '2027-12-31' },
        notes: { type: 'string', description: 'Notes or remarks (optional)' },
      },
      required: ['file', 'document_type'],
    },
  })
  @ApiResponse({ status: 201, description: 'Document uploaded successfully' })
  @ApiResponse({ status: 400, description: 'File missing, invalid type, or duplicate document type' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async uploadCompanyDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UploadCompanyDocumentDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.DRIVERS.NO_FILE_PROVIDED,
      });
    }

    const data = await this.companiesService.uploadCompanyDocument(id, dto, file);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.DOCUMENTS_UPLOADED);
  }

  /**
   * PATCH /api/v1/companies/:id/documents/:documentId/status or PATCH /api/v1/admin/companies/:id/documents/:documentId/status
   * Updates verification status of a company document (ADM-012)
   */
  @Patch(COMPANIES_ROUTES.DOCUMENT_STATUS)
  @Roles('admin')
  @ApiOperation({ summary: 'Update document verification status (ADM-012)', description: "Set to 'verified' or 'rejected'. Verified documents are locked from further status changes. A rejection notes field is required when rejecting." })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiParam({ name: 'documentId', description: 'Document ID', example: 5 })
  @ApiResponse({ status: 200, description: 'Document status updated' })
  @ApiResponse({ status: 400, description: 'Invalid status or missing rejection notes' })
  @ApiResponse({ status: 404, description: 'Company or document not found' })
  async updateCompanyDocumentStatus(
    @Param('id', ParseIntPipe) id: number,
    @Param('documentId', ParseIntPipe) documentId: number,
    @Body() dto: UpdateCompanyDocumentStatusDto,
  ) {
    const data = await this.companiesService.updateDocumentStatus(id, documentId, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.DOCUMENT_STATUS_UPDATED);
  }

  /**
   * GET /api/v1/companies/:id/documents/:documentId/download or GET /api/v1/admin/companies/:id/documents/:documentId/download
   * Downloads a specific company document
   */
  @Get(COMPANIES_ROUTES.DOCUMENT_DOWNLOAD)
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Download a company document file' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiParam({ name: 'documentId', description: 'Document ID', example: 5 })
  @ApiResponse({ status: 200, description: 'File download stream' })
  @ApiResponse({ status: 404, description: 'Document or file not found' })
  async downloadCompanyDocument(
    @Param('id', ParseIntPipe) id: number,
    @Param('documentId', ParseIntPipe) documentId: number,
    @Res() res: Response,
  ) {
    const { filePath, mimeType, originalFilename } =
      await this.companiesService.getDocumentForDownload(id, documentId);

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${originalFilename}"`);
    res.sendFile(filePath);
  }

  /**
   * DELETE /api/v1/companies/:id/documents/:documentId or DELETE /api/v1/admin/companies/:id/documents/:documentId
   * Deletes a company document
   */
  @Delete(COMPANIES_ROUTES.DOCUMENT_BY_ID)
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Delete a company document' })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiParam({ name: 'documentId', description: 'Document ID', example: 5 })
  @ApiResponse({ status: 200, description: 'Document deleted' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async deleteCompanyDocument(
    @Param('id', ParseIntPipe) id: number,
    @Param('documentId', ParseIntPipe) documentId: number,
  ) {
    await this.companiesService.deleteCompanyDocument(id, documentId);
    return ResponseUtil.success(null, MESSAGES.COMPANIES.DOCUMENT_DELETED);
  }

  /**
   * POST /api/v1/companies/:id/submit-review or POST /api/v1/admin/companies/:id/submit-review
   * Transitions company onboarding status to under_review after compliance docs are submitted
   */
  @Post(COMPANIES_ROUTES.SUBMIT_REVIEW)
  @Roles('admin', 'partner')
  @ApiOperation({ summary: 'Submit company for compliance review', description: "Transitions company status from 'onboarding' to 'under_review'. Requires at least one document uploaded." })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 201, description: 'Submitted for review' })
  @ApiResponse({ status: 400, description: 'No documents uploaded' })
  async submitForReview(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.submitForReview(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SUBMITTED_FOR_REVIEW);
  }

  /**
   * POST /api/v1/companies/:id/verify or POST /api/v1/admin/companies/:id/verify
   * Admin approves and verifies company compliance status
   */
  @Post(COMPANIES_ROUTES.VERIFY)
  @Roles('admin')
  @ApiOperation({ summary: 'Admin verifies company compliance', description: "Transitions company status to 'verified'. Unlocks order creation for the company." })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 201, description: 'Company verified successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async verifyCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.verifyCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.VERIFIED);
  }

  /**
   * POST /api/v1/companies/:id/block or POST /api/v1/admin/companies/:id/block
   * Admin blocks / suspends a company account, revoking active sessions and blocking logins.
   */
  @Post(COMPANIES_ROUTES.BLOCK)
  @Roles('admin')
  @ApiOperation({ summary: 'Admin blocks/suspends company', description: "Transitions company status to 'suspended' and terminates active login sessions." })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Company blocked successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async blockCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.blockCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.BLOCKED);
  }

  /**
   * POST /api/v1/companies/:id/allow or POST /api/v1/admin/companies/:id/allow
   * Admin allows / activates a company account, restoring portal access.
   */
  @Post(COMPANIES_ROUTES.ALLOW)
  @Roles('admin')
  @ApiOperation({ summary: 'Admin allows/activates company', description: "Transitions company status to 'active' and restores portal access." })
  @ApiParam({ name: 'id', description: 'Company ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Company allowed successfully' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async allowCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.allowCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.ALLOWED);
  }
}

