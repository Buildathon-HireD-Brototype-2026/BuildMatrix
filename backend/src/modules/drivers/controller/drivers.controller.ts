import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Query,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
  Req,
  Res,
  BadRequestException,
  UnauthorizedException,
  HttpStatus,
  Optional,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { Request, Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { ApiTags, ApiBearerAuth, ApiConsumes, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Public } from '../../../shared/decorators/public.decorator';
import { DriversService } from '../service/drivers.service';
import {
  CreateDriverProfileDto,
  UploadDocumentDto,
  KycPresignedUrlDto,
  KycStepPersonalDto,
  KycStepSelfieDto,
  KycStepDocumentDto,
  KycStepNomineeDto,
  AdminApproveKycDto,
  AdminRejectKycDto,
  CreateAvailabilitySlotDto,
  UpdateAvailabilitySlotDto,
  SavePushTokenDto,
} from '../validation/drivers.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { DRIVERS_ROUTES } from '../routes/drivers.routes';
import { MAX_FILE_SIZE, ALLOWED_MIME_TYPES } from '../../../config/upload.config';
import { isDangerousExtension, isAllowedExtension, verifyFileSignature } from '../../../shared/utils/file-validation.util';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';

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
      // Generate a safe temporary filename (UUID) — never trust originalname
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (_req: any, file: any, cb: any) => {
    // Check for dangerous/executable file extensions
    if (isDangerousExtension(file.originalname)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.DANGEROUS_FILE,
          message: MESSAGES.DRIVERS.DANGEROUS_FILE_DETECTED,
        }),
        false,
      );
    }

    // Check allowed file extension
    if (!isAllowedExtension(file.originalname)) {
      return cb(
        new BadRequestException({
          code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
          message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
        }),
        false,
      );
    }

    // Check allowed MIME type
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

@ApiTags('Drivers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([DRIVERS_ROUTES.ROOT, DRIVERS_ROUTES.ADMIN_ROOT])
export class DriversController {
  constructor(
    private readonly driversService: DriversService,
    @Optional() private readonly r2StorageService?: R2StorageService,
  ) {}

  @Get()
  @Roles('admin')
  @ApiOperation({ summary: 'List all driver profiles (admin)', description: 'Returns drivers sorted by proximity to the pickup location and enriched with real-time availability.' })
  @ApiQuery({ name: 'pickup_pincode',  required: false, description: 'Pickup pincode — drivers in same pincode ranked #1', example: '670641' })
  @ApiQuery({ name: 'pickup_district', required: false, description: 'Pickup district — fallback tier 2', example: 'Kannur' })
  @ApiQuery({ name: 'pickup_state',    required: false, description: 'Pickup state — fallback tier 3', example: 'Kerala' })
  @ApiQuery({ name: 'date',            required: false, description: 'Scheduled date (YYYY-MM-DD) to check availability', example: '2026-10-15' })
  @ApiQuery({ name: 'time',            required: false, description: 'Scheduled time (HH:mm) to check trip conflict', example: '10:00' })
  @ApiQuery({ name: 'status',          required: false, description: 'Filter fleet by status: active, blocked, etc.', example: 'blocked' })
  @ApiQuery({ name: 'search',          required: false, description: 'Search fleet by name, phone, email, license', example: 'Rohith' })
  @ApiResponse({ status: 200, description: 'Drivers retrieved and sorted by proximity with availability status' })
  async getAllDrivers(
    @Query('pickup_pincode')  pickupPincode?:  string,
    @Query('pickup_district') pickupDistrict?: string,
    @Query('pickup_state')    pickupState?:    string,
    @Query('date')            date?:           string,
    @Query('time')            time?:           string,
    @Query('status')          status?:         string,
    @Query('search')          search?:         string,
  ) {
    if (pickupPincode || pickupDistrict || pickupState || (date && time)) {
      const data = await this.driversService.getAssignableDrivers(
        pickupPincode,
        pickupDistrict,
        pickupState,
        date,
        time,
      );
      return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
    }

    const data = await this.driversService.getAllDrivers(status, search);
    return { message: MESSAGES.SUCCESS.DATA_RETRIEVED, data };
  }

  @Get([DRIVERS_ROUTES.ROSTER, 'admin/roster'])
  @Roles('admin')
  @ApiOperation({ summary: 'Get daily driver availability roster (admin)' })
  @ApiQuery({ name: 'date',     required: false, description: 'Target date (YYYY-MM-DD)', example: '2026-10-15' })
  @ApiQuery({ name: 'district', required: false, description: 'Filter by district', example: 'Kannur' })
  @ApiQuery({ name: 'search',   required: false, description: 'Search by name, phone, or license', example: 'Rohith' })
  @ApiResponse({ status: 200, description: 'Driver daily roster retrieved' })
  async getRoster(
    @Query('date')     date?:     string,
    @Query('district') district?: string,
    @Query('search')   search?:   string,
  ) {
    const data = await this.driversService.getRoster(date, district, search);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  // ==========================================
  // DRIVER AVAILABILITY & SHIFTS
  // ==========================================

  @Get(DRIVERS_ROUTES.AVAILABILITY)
  @Roles('driver', 'admin')
  @ApiOperation({ summary: 'Get driver availability calendar slots' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Filter from date (YYYY-MM-DD)', example: '2026-10-01' })
  @ApiQuery({ name: 'endDate', required: false, description: 'Filter to date (YYYY-MM-DD)', example: '2026-10-31' })
  @ApiQuery({ name: 'driverId', required: false, description: 'Driver ID (required for admin users)', example: 11 })
  @ApiResponse({ status: 200, description: 'Availability slots retrieved' })
  async getAvailability(
    @Req() req: Request,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('driverId') driverId?: string,
  ) {
    const user = req.user as any;

    // If admin, allow fetching for specified driverId
    if (user.role === 'admin') {
      if (driverId) {
        const slots = await this.driversService.getDriverMonthlyCalendar(Number(driverId));
        return {
          message: 'Driver availability slots retrieved',
          data: slots,
        };
      }
    }

    const data = await this.driversService.getAvailability(user.id, startDate, endDate);
    return {
      message: 'Driver availability slots retrieved',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.AVAILABILITY)
  @Roles('driver')
  @ApiOperation({ summary: 'Create availability slot', description: 'Mark a shift window as available, unavailable, or on leave.' })
  @ApiBody({ type: CreateAvailabilitySlotDto })
  @ApiResponse({ status: 201, description: 'Slot created' })
  async createAvailability(
    @Req() req: Request,
    @Body() dto: CreateAvailabilitySlotDto,
  ) {
    const user = req.user as any;
    const data = await this.driversService.createAvailability(user.id, dto);
    return {
      message: 'Driver availability slot created successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.AVAILABILITY_BY_ID)
  @Roles('driver')
  @ApiOperation({ summary: 'Update availability slot' })
  @ApiParam({ name: 'id', description: 'Availability slot ID', example: 3 })
  @ApiBody({ type: UpdateAvailabilitySlotDto })
  @ApiResponse({ status: 200, description: 'Slot updated' })
  @ApiResponse({ status: 404, description: 'Slot not found' })
  async updateAvailability(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAvailabilitySlotDto,
  ) {
    const user = req.user as any;
    const data = await this.driversService.updateAvailability(user.id, id, dto);
    return {
      message: 'Driver availability slot updated successfully',
      data,
    };
  }

  @Delete(DRIVERS_ROUTES.AVAILABILITY_BY_ID)
  @Roles('driver')
  @ApiOperation({ summary: 'Delete availability slot' })
  @ApiParam({ name: 'id', description: 'Availability slot ID', example: 3 })
  @ApiResponse({ status: 200, description: 'Slot deleted' })
  @ApiResponse({ status: 404, description: 'Slot not found' })
  async deleteAvailability(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = req.user as any;
    await this.driversService.deleteAvailability(user.id, id);
    return {
      message: 'Driver availability slot deleted successfully',
      data: { id },
    };
  }

  @Get(DRIVERS_ROUTES.BY_ID)
  @Roles('admin')
  @ApiOperation({ summary: 'Get driver profile by ID (admin)' })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiResponse({ status: 200, description: 'Driver retrieved' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async getDriverById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.getDriverById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  @Roles('admin')
  @ApiOperation({ summary: 'Create driver profile (admin)', description: 'Admin creates a driver record linked to an existing user account.' })
  @ApiBody({ type: CreateDriverProfileDto })
  @ApiResponse({ status: 201, description: 'Driver profile created' })
  async createDriver(@Body() dto: CreateDriverProfileDto) {
    const data = await this.driversService.createDriver(dto);
    return {
      message: MESSAGES.DRIVERS.ONBOARDED,
      data,
    };
  }

  @Post(DRIVERS_ROUTES.UPLOAD_DOCUMENT)
  @Roles('admin', 'driver')
  @UseInterceptors(FileInterceptor('file', multerOptions))
  @ApiOperation({ summary: 'Upload driver document (BEA-002)', description: 'Upload license, identity, or selfie document. File must be PDF/JPG/PNG under 10MB.' })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Driver document upload',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary', description: 'Document file (PDF, JPG, JPEG, PNG)' },
        document_type: { type: 'string', enum: ['license', 'identity', 'selfie'], description: 'Type of document' },
        expiry_date: { type: 'string', format: 'date', description: 'Document expiry date (optional)', example: '2030-12-31' },
      },
      required: ['file', 'document_type'],
    },
  })
  @ApiResponse({ status: 201, description: 'Document uploaded' })
  @ApiResponse({ status: 400, description: 'Invalid file type, size, or missing file' })
  async uploadDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    if (!file) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.DRIVERS.NO_FILE_PROVIDED,
      });
    }

    const data = await this.driversService.uploadDocument(
      id,
      dto,
      file,
      user.id,
      user.role,
    );

    return {
      message: MESSAGES.DRIVERS.DOCUMENTS_UPLOADED,
      data,
    };
  }

  @Get(DRIVERS_ROUTES.DOCUMENTS)
  @Roles('admin', 'driver')
  @ApiOperation({ summary: 'List driver documents' })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiResponse({ status: 200, description: 'Documents retrieved' })
  async getDriverDocuments(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const user = req.user as any;
    const data = await this.driversService.getDriverDocuments(id, user.id, user.role);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(DRIVERS_ROUTES.DOCUMENT_DOWNLOAD)
  @Roles('admin', 'driver')
  @ApiOperation({ summary: 'Download a driver document file' })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiParam({ name: 'documentId', description: 'Document ID', example: 8 })
  @ApiResponse({ status: 200, description: 'File download stream' })
  @ApiResponse({ status: 403, description: 'Access denied — not your document' })
  @ApiResponse({ status: 404, description: 'Document or file not found' })
  async downloadDocument(
    @Param('id', ParseIntPipe) id: number,
    @Param('documentId', ParseIntPipe) documentId: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const user = req.user as any;
    const { filePath, mimeType, originalFilename } = await this.driversService.getDocumentForDownload(
      id,
      documentId,
      user.id,
      user.role,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${originalFilename}"`);
    res.sendFile(filePath);
  }

  // ==========================================
  // DRIVER APP: 5-STEP KYC FLOW ENDPOINTS
  // ==========================================

  @Get(DRIVERS_ROUTES.KYC_STATE)
  @Roles('driver')
  @ApiOperation({ summary: 'Get driver KYC state', description: 'Returns current KYC progress, all saved steps, uploaded document metadata, and any rejection feedback for the authenticated driver.' })
  @ApiResponse({ status: 200, description: 'KYC state retrieved' })
  async getKycState(@Req() req: Request) {
    const user = req.user as any;
    const data = await this.driversService.getKycState(user.id);
    return {
      message: 'Driver KYC state retrieved successfully',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.KYC_UPLOAD_URL)
  @Roles('driver')
  @ApiOperation({
    summary: 'Get pre-signed R2 upload URL',
    description: 'Returns a short-lived PUT URL for direct client-side document upload to Cloudflare R2. Use the returned key as the image URL in subsequent KYC step calls.',
  })
  @ApiResponse({ status: 201, description: 'Pre-signed URL generated', schema: { example: { uploadUrl: 'https://...', key: 'kyc/docs/uuid.jpg' } } })
  async getKycUploadUrl(@Req() req: Request, @Body() dto: KycPresignedUrlDto) {
    const user = req.user as any;
    const mimeType = dto.mimeType || dto.mime_type || 'image/jpeg';
    const data = await this.driversService.getKycUploadUrl(user.id, dto.slot, mimeType);
    return {
      message: 'Presigned upload URL generated successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_LOCAL_UPLOAD)
  @Public()
  @ApiOperation({ summary: 'Local dev direct file upload endpoint (simulates R2 presigned PUT with signature verification)' })
  async handleLocalUpload(
    @Query('fileKey') fileKey: string,
    @Query('expires') expires: string,
    @Query('signature') signature: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (!fileKey || typeof fileKey !== 'string') {
      throw new BadRequestException('fileKey query parameter is required');
    }

    // 1. Authorization / Signature check
    const r2Service = this.r2StorageService || (this.driversService as any)?.getR2StorageService?.();
    const hasValidSignature = r2Service ? r2Service.verifyLocalSignature(fileKey, expires, signature) : false;
    const userRole = (req as any).user?.role;
    const hasValidJwt = Boolean(userRole && ['driver', 'admin'].includes(userRole));

    if (!hasValidSignature && !hasValidJwt) {
      throw new UnauthorizedException({
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Invalid, missing, or expired upload signature. Access denied.',
      });
    }

    // 2. Strict Directory Traversal Prevention
    if (
      fileKey.includes('..') ||
      fileKey.includes('\0') ||
      path.isAbsolute(fileKey) ||
      fileKey.startsWith('/') ||
      fileKey.startsWith('\\')
    ) {
      throw new BadRequestException('Invalid fileKey: directory traversal sequences are forbidden');
    }

    const baseUploadsDir = path.resolve(process.cwd(), 'uploads');
    const destPath = path.resolve(baseUploadsDir, path.normalize(fileKey));
    const relative = path.relative(baseUploadsDir, destPath);

    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new BadRequestException('Path traversal detected: file destination is outside uploads directory');
    }

    // 3. Allowed Extensions Check (JPG, PNG, PDF, WEBP)
    if (!isAllowedExtension(destPath) || isDangerousExtension(destPath)) {
      throw new BadRequestException('Disallowed file extension. Only image (JPG, PNG, WEBP) and PDF files are allowed.');
    }

    // 4. Ensure destination folder exists
    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    // 5. Stream with strict size limitation (MAX_FILE_SIZE = 5MB)
    const writeStream = fs.createWriteStream(destPath);
    let uploadedBytes = 0;
    let isAborted = false;

    req.on('data', (chunk: Buffer) => {
      uploadedBytes += chunk.length;
      if (uploadedBytes > MAX_FILE_SIZE && !isAborted) {
        isAborted = true;
        req.unpipe(writeStream);
        writeStream.destroy();
        if (fs.existsSync(destPath)) {
          try {
            fs.unlinkSync(destPath);
          } catch {}
        }
        return res.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
          success: false,
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: `File size exceeds the maximum allowed limit of ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
          },
        });
      }
    });

    req.pipe(writeStream);

    writeStream.on('finish', () => {
      if (isAborted) return;

      // 6. Magic Bytes Validation (prevent MIME-spoofing)
      const declaredContentType = req.headers['content-type']?.split(';')[0]?.trim() || '';
      if (declaredContentType && declaredContentType !== 'application/octet-stream') {
        const isValid = verifyFileSignature(destPath, declaredContentType);
        if (!isValid) {
          try {
            fs.unlinkSync(destPath);
          } catch {}
          return res.status(HttpStatus.BAD_REQUEST).json({
            success: false,
            error: {
              code: 'INVALID_FILE_SIGNATURE',
              message: 'File content does not match declared MIME type (MIME spoofing detected)',
            },
          });
        }
      }

      return res.status(HttpStatus.OK).json({
        success: true,
        message: 'File uploaded locally successfully',
        fileKey: path.relative(baseUploadsDir, destPath).replace(/\\/g, '/'),
      });
    });

    writeStream.on('error', (err) => {
      if (isAborted) return;
      return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: { message: err.message },
      });
    });
  }

  @Get(DRIVERS_ROUTES.KYC_VIEW)
  @Public()
  @ApiOperation({ summary: 'View document, selfie, or receipt image with signature verification' })
  async viewStoredFile(
    @Query('key') key: string,
    @Query('expires') expires: string,
    @Query('signature') signature: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (!key || typeof key !== 'string') {
      throw new BadRequestException('Storage key is required');
    }

    // 1. Signature / Authorization Verification
    const r2Service = this.r2StorageService || (this.driversService as any)?.getR2StorageService?.();
    const hasValidSignature = r2Service ? r2Service.verifyLocalSignature(key, expires, signature) : false;
    const userRole = (req as any).user?.role;
    const hasValidJwt = Boolean(userRole && ['driver', 'admin', 'partner'].includes(userRole));

    if (!hasValidSignature && !hasValidJwt) {
      throw new UnauthorizedException({
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Invalid, missing, or expired view signature. Access denied.',
      });
    }

    // 2. Strict Path Traversal Defense
    if (
      key.includes('..') ||
      key.includes('\0') ||
      path.isAbsolute(key) ||
      key.startsWith('/') ||
      key.startsWith('\\')
    ) {
      throw new BadRequestException('Invalid storage key: directory traversal sequences are forbidden');
    }

    const baseUploadsDir = path.resolve(process.cwd(), 'uploads');
    const safePath = path.resolve(baseUploadsDir, path.normalize(key));
    const relative = path.relative(baseUploadsDir, safePath);

    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new BadRequestException('Path traversal detected: requested file is outside uploads directory');
    }

    // 3. Extension check
    if (!isAllowedExtension(safePath) || isDangerousExtension(safePath)) {
      throw new BadRequestException('Access to requested file type is forbidden');
    }

    if (!fs.existsSync(safePath)) {
      return res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        error: { message: 'Requested document or image is not found in storage' },
      });
    }

    return res.sendFile(safePath);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_PERSONAL)
  @Roles('driver')
  @ApiOperation({ summary: 'KYC Step 1 — Save personal details', description: 'Saves name, DOB, gender, email, and residential address. Accepts DD/MM/YYYY or YYYY-MM-DD for date.' })
  @ApiBody({ type: KycStepPersonalDto })
  @ApiResponse({ status: 201, description: 'Personal details saved' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async saveKycPersonal(@Req() req: Request, @Body() dto: KycStepPersonalDto) {
    const user = req.user as any;
    const data = await this.driversService.saveKycPersonal(user.id, dto);
    return {
      message: 'Personal details saved successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_PERSONAL)
  @ApiOperation({ summary: 'KYC Step 1 — Update personal details' })
  async updateKycPersonal(@Req() req: Request, @Body() dto: KycStepPersonalDto) {
    return this.saveKycPersonal(req, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_SELFIE)
  @Roles('driver')
  @ApiOperation({ summary: 'KYC Step 2 — Save profile selfie', description: 'Provide the R2 storage key from the pre-signed upload URL step.' })
  @ApiBody({ type: KycStepSelfieDto })
  @ApiResponse({ status: 201, description: 'Selfie saved' })
  async saveKycSelfie(@Req() req: Request, @Body() dto: KycStepSelfieDto) {
    const user = req.user as any;
    const data = await this.driversService.saveKycSelfie(user.id, dto);
    return {
      message: 'Profile selfie saved successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_SELFIE)
  @ApiOperation({ summary: 'KYC Step 2 — Update profile selfie' })
  async updateKycSelfie(@Req() req: Request, @Body() dto: KycStepSelfieDto) {
    return this.saveKycSelfie(req, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_DOCUMENT)
  @Roles('driver')
  @ApiOperation({
    summary: 'KYC Step 3 — Save a core document',
    description: 'Save one of: driving_licence, identity_card, pan_card, or police_clearance. For driving_licence, also pass license_types array.',
  })
  @ApiParam({ name: 'type', description: 'Document type', enum: ['driving_licence', 'identity_card', 'pan_card', 'police_clearance'], example: 'driving_licence' })
  @ApiBody({ type: KycStepDocumentDto })
  @ApiResponse({ status: 201, description: 'Document saved' })
  @ApiResponse({ status: 400, description: 'Missing required fields for this document type' })
  async saveKycDocument(
    @Req() req: Request,
    @Param('type') type: string,
    @Body() dto: KycStepDocumentDto,
  ) {
    const user = req.user as any;
    const data = await this.driversService.saveKycDocument(user.id, type, dto);
    return {
      message: `${type} document saved successfully`,
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_DOCUMENT)
  @ApiOperation({ summary: 'KYC Step 3 — Update core document' })
  async updateKycDocument(
    @Req() req: Request,
    @Param('type') type: string,
    @Body() dto: KycStepDocumentDto,
  ) {
    return this.saveKycDocument(req, type, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_NOMINEE)
  @Roles('driver')
  @ApiOperation({ summary: 'KYC Step 4 — Save nominee & emergency contact', description: 'Saves the nominee name, relationship, DOB, emergency phone, and ID proof document key.' })
  @ApiBody({ type: KycStepNomineeDto })
  @ApiResponse({ status: 201, description: 'Nominee details saved' })
  async saveKycNominee(@Req() req: Request, @Body() dto: KycStepNomineeDto) {
    const user = req.user as any;
    const data = await this.driversService.saveKycNominee(user.id, dto);
    return {
      message: 'Nominee details saved successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_NOMINEE)
  @ApiOperation({ summary: 'KYC Step 4 — Update nominee & emergency contact' })
  async updateKycNominee(@Req() req: Request, @Body() dto: KycStepNomineeDto) {
    return this.saveKycNominee(req, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_SUBMIT)
  @Roles('driver')
  @ApiOperation({
    summary: 'KYC Step 5 — Submit dossier for admin review',
    description: 'Final submission. Validates all 4 core documents are present (PCC strictly required). Transitions status to under_review.',
  })
  @ApiResponse({ status: 201, description: 'KYC submitted — now under admin review' })
  @ApiResponse({ status: 400, description: 'Missing mandatory documents (e.g. PCC not uploaded)' })
  async submitKyc(@Req() req: Request) {
    const user = req.user as any;
    const data = await this.driversService.submitKyc(user.id);
    return {
      message: 'KYC submitted successfully and is now under review',
      data,
    };
  }

  @Get(DRIVERS_ROUTES.KYC_PINCODE)
  @Roles('driver')
  @ApiOperation({ summary: 'Lookup Indian PIN code', description: 'Resolves state and district from a 6-digit Indian postal PIN code using backend proxy with caching.' })
  @ApiParam({ name: 'pincode', description: '6-digit Indian postal PIN code', example: '682017' })
  @ApiResponse({ status: 200, description: 'Location resolved', schema: { example: { state: 'Kerala', district: 'Ernakulam' } } })
  @ApiResponse({ status: 400, description: 'Invalid or unrecognised PIN code' })
  async lookupPincode(@Param('pincode') pincode: string) {
    const data = await this.driversService.lookupPincode(pincode);
    return {
      message: 'Postal PIN code resolved successfully',
      data,
    };
  }

  // ==========================================
  // DRIVER ROSTER & AVAILABILITY CALENDAR (ADMIN & DRIVER)
  // ==========================================


  @Get([DRIVERS_ROUTES.ADMIN_DRIVER_CALENDAR, 'admin/:id/calendar'])
  @Roles('admin')
  @ApiOperation({ summary: 'Get monthly calendar of shifts and trips for an individual driver (admin)' })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 11 })
  @ApiQuery({ name: 'month', required: false, description: 'Target month (YYYY-MM)', example: '2026-10' })
  @ApiResponse({ status: 200, description: 'Driver monthly calendar retrieved' })
  async getDriverCalendar(
    @Param('id', ParseIntPipe) id: number,
    @Query('month') month?: string,
  ) {
    const data = await this.driversService.getDriverMonthlyCalendar(id, month);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }



  // ==========================================
  // ADMIN PORTAL: KYC VERIFICATION ENDPOINTS
  // ==========================================

  @Get(DRIVERS_ROUTES.ADMIN_KYC_QUEUE)
  @Roles('admin')
  @ApiOperation({ summary: 'Admin: Get pending KYC queue', description: 'Returns paginated list of drivers with under_review status awaiting admin dossier inspection.' })
  @ApiQuery({ name: 'page', required: false, example: 1, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, example: 20, description: 'Results per page' })
  @ApiResponse({ status: 200, description: 'KYC queue retrieved' })
  async getAdminKycQueue(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20',
  ) {
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const data = await this.driversService.getAdminKycQueue(pageNum, limitNum);
    return {
      message: 'KYC verification queue retrieved',
      data,
    };
  }

  @Get(DRIVERS_ROUTES.ADMIN_KYC_DOSSIER)
  @Roles('admin')
  @ApiOperation({ summary: 'Admin: Get full driver KYC dossier', description: 'Returns all KYC steps, documents with signed viewing URLs, selfie, nominee, and rejection history.' })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiResponse({ status: 200, description: 'Dossier retrieved' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async getAdminKycDossier(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.getAdminKycDossier(id);
    return {
      message: 'Driver dossier retrieved successfully',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.ADMIN_KYC_APPROVE)
  @Roles('admin')
  @ApiOperation({
    summary: 'Admin: Approve driver KYC',
    description: "Activates the driver account (status → 'active'), approves all submitted documents, and sends an instant push notification to the driver's phone.",
  })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiBody({ type: AdminApproveKycDto, required: false })
  @ApiResponse({ status: 201, description: 'Driver KYC approved and activated' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async adminApproveKyc(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Body() dto?: AdminApproveKycDto,
  ) {
    const admin = req.user as any;
    const data = await this.driversService.adminApproveKyc(id, admin.id, dto);
    return {
      message: 'Driver KYC successfully approved and activated',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.ADMIN_KYC_REJECT)
  @Roles('admin')
  @ApiOperation({
    summary: 'Admin: Reject driver KYC',
    description: "Sets driver status to 'rejected' with a reason and flags specific documents. The driver sees the reason in the app and can resubmit. Sends a push notification.",
  })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiBody({ type: AdminRejectKycDto })
  @ApiResponse({ status: 201, description: 'KYC rejected and driver notified' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async adminRejectKyc(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Body() dto: AdminRejectKycDto,
  ) {
    const admin = req.user as any;
    const data = await this.driversService.adminRejectKyc(id, admin.id, dto);
    return {
      message: 'Driver KYC rejected and feedback recorded',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.BLOCK)
  @Roles('admin')
  @ApiOperation({
    summary: 'Admin: Block / suspend driver',
    description: 'Sets driver and user status to blocked, immediately revoking active refresh tokens and preventing dispatch.',
  })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiBody({ schema: { type: 'object', properties: { reason: { type: 'string' } } }, required: false })
  @ApiResponse({ status: 200, description: 'Driver blocked and session terminated' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async blockDriver(
    @Param('id', ParseIntPipe) id: number,
    @Body() body?: { reason?: string },
  ) {
    const data = await this.driversService.blockDriver(id, body?.reason);
    return {
      message: 'Driver blocked successfully and active sessions revoked',
      data,
    };
  }

  @Post([DRIVERS_ROUTES.ALLOW, DRIVERS_ROUTES.UNBLOCK])
  @Roles('admin')
  @ApiOperation({
    summary: 'Admin: Allow / unblock driver',
    description: 'Restores driver and user status to active, permitting them to login and accept trips.',
  })
  @ApiParam({ name: 'id', description: 'Driver ID', example: 4 })
  @ApiResponse({ status: 200, description: 'Driver restored to active status' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async allowDriver(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.allowDriver(id);
    return {
      message: 'Driver successfully restored to active status',
      data,
    };
  }

  // ==========================================
  // PUSH NOTIFICATIONS
  // ==========================================

  @Post(DRIVERS_ROUTES.PUSH_TOKEN)
  @Roles('driver')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Register Expo push notification token',
    description: "Saves the driver's Expo push token to the database. Called automatically on app startup after login. Used to send KYC approval/rejection notifications.",
  })
  @ApiBody({ type: SavePushTokenDto })
  @ApiResponse({ status: 201, description: 'Push token registered' })
  @ApiResponse({ status: 400, description: 'Invalid Expo push token format' })
  async savePushToken(@Req() req: Request, @Body() dto: SavePushTokenDto) {
    const user = req.user as any;
    await this.driversService.savePushToken(user.id, dto.expo_push_token);
    return { message: 'Push token registered successfully' };
  }
}

