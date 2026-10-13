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
  async getAllCompanies(@Query() query?: QueryCompanyDto) {
    const data = await this.companiesService.getAllCompanies(query);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * GET /api/v1/companies/:id or GET /api/v1/admin/companies/:id
   * Retrieves single company details by ID
   */
  @Get(COMPANIES_ROUTES.BY_ID)
  async getCompanyById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.getCompanyById(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * POST /api/v1/companies or POST /api/v1/admin/companies
   * Creates a new enterprise client / company
   */
  @Post()
  async createCompany(@Body() dto: CreateCompanyDto) {
    const data = await this.companiesService.createCompany(dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.CREATED);
  }

  /**
   * PATCH /api/v1/companies/:id or PATCH /api/v1/admin/companies/:id
   * Updates company metadata (name, contact, phone, email, address, status, split)
   */
  @Patch(COMPANIES_ROUTES.BY_ID)
  async updateCompany(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanyDto,
  ) {
    const data = await this.companiesService.updateCompany(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.UPDATED);
  }

  /**
   * DELETE /api/v1/companies/:id or DELETE /api/v1/admin/companies/:id
   * Soft-deletes / deactivates a company (sets status='inactive')
   */
  @Delete(COMPANIES_ROUTES.BY_ID)
  async deleteCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.deleteCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.DELETED);
  }

  /**
   * PATCH /api/v1/companies/:id/split or PATCH /api/v1/admin/companies/:id/split
   * Updates commission / revenue split percentages between driver & company
   */
  @Patch(COMPANIES_ROUTES.SPLIT)
  async updateSplit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanySplitDto,
  ) {
    const data = await this.companiesService.updateSplit(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SPLIT_UPDATED);
  }

  /**
   * GET /api/v1/companies/:id/documents or GET /api/v1/admin/companies/:id/documents
   * Lists all uploaded compliance documents for a company (ADM-011)
   */
  @Get(COMPANIES_ROUTES.DOCUMENTS)
  @ApiOperation({ summary: 'Get all company documents (ADM-011)' })
  async getCompanyDocuments(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.getCompanyDocuments(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * POST /api/v1/companies/:id/documents or POST /api/v1/admin/companies/:id/documents
   * Uploads a compliance document for a company (ADM-012)
   */
  @Post(COMPANIES_ROUTES.DOCUMENTS)
  @UseInterceptors(FileInterceptor('file', multerOptions))
  @ApiOperation({ summary: 'Upload a company document (ADM-012)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Company document upload',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary', description: 'Document file (PDF, JPG, PNG)' },
        document_type: { type: 'string', description: 'Type of company document' },
        expiry_date: { type: 'string', format: 'date', description: 'Document expiry date (optional)' },
        notes: { type: 'string', description: 'Notes or remarks (optional)' },
      },
      required: ['file', 'document_type'],
    },
  })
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
  @ApiOperation({ summary: 'Update company document verification status (ADM-012)' })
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
  @ApiOperation({ summary: 'Download a company document' })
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
  @ApiOperation({ summary: 'Delete a company document' })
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
  @ApiOperation({ summary: 'Submit company documents for review (transitions status to under_review)' })
  async submitForReview(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.submitForReview(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SUBMITTED_FOR_REVIEW);
  }

  /**
   * POST /api/v1/companies/:id/verify or POST /api/v1/admin/companies/:id/verify
   * Admin approves and verifies company compliance status
   */
  @Post(COMPANIES_ROUTES.VERIFY)
  @ApiOperation({ summary: 'Admin approves company status to verified' })
  async verifyCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.verifyCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.VERIFIED);
  }
}
