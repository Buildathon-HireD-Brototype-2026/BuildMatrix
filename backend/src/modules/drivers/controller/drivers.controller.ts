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
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { Request, Response } from 'express';
import * as path from 'path';
import * as crypto from 'crypto';
import { ApiTags, ApiBearerAuth, ApiConsumes, ApiBody, ApiOperation } from '@nestjs/swagger';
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
  constructor(private readonly driversService: DriversService) {}

  @Get()
  @ApiOperation({ summary: 'Get all drivers' })
  async getAllDrivers() {
    const data = await this.driversService.getAllDrivers();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(DRIVERS_ROUTES.BY_ID)
  @ApiOperation({ summary: 'Get driver by ID' })
  async getDriverById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.getDriverById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  @ApiOperation({ summary: 'Create driver profile' })
  async createDriver(@Body() dto: CreateDriverProfileDto) {
    const data = await this.driversService.createDriver(dto);
    return {
      message: MESSAGES.DRIVERS.ONBOARDED,
      data,
    };
  }

  @Post(DRIVERS_ROUTES.UPLOAD_DOCUMENT)
  @UseInterceptors(FileInterceptor('file', multerOptions))
  @ApiOperation({ summary: 'Upload a driver document (BEA-002)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Driver document upload',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary', description: 'Document file (PDF, JPG, JPEG, PNG)' },
        document_type: { type: 'string', enum: ['license', 'identity', 'selfie'], description: 'Type of document' },
        expiry_date: { type: 'string', format: 'date', description: 'Document expiry date (optional)' },
      },
      required: ['file', 'document_type'],
    },
  })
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
  @ApiOperation({ summary: 'Get driver documents' })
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
  @ApiOperation({ summary: 'Download a specific driver document' })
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
  @ApiOperation({ summary: 'Get current driver KYC state, draft steps, and rejection feedback' })
  async getKycState(@Req() req: Request) {
    const user = req.user as any;
    const data = await this.driversService.getKycState(user.id);
    return {
      message: 'Driver KYC state retrieved successfully',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.KYC_UPLOAD_URL)
  @ApiOperation({ summary: 'Generate pre-signed R2 PUT upload URL for direct document upload' })
  async getKycUploadUrl(@Req() req: Request, @Body() dto: KycPresignedUrlDto) {
    const user = req.user as any;
    const mimeType = dto.mimeType || dto.mime_type || 'image/jpeg';
    const data = await this.driversService.getKycUploadUrl(user.id, dto.slot, mimeType);
    return {
      message: 'Presigned upload URL generated successfully',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_PERSONAL)
  @ApiOperation({ summary: 'Save KYC Step 1: Personal Details' })
  async saveKycPersonal(@Req() req: Request, @Body() dto: KycStepPersonalDto) {
    const user = req.user as any;
    const data = await this.driversService.saveKycPersonal(user.id, dto);
    return {
      message: 'Personal details saved successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_PERSONAL)
  async updateKycPersonal(@Req() req: Request, @Body() dto: KycStepPersonalDto) {
    return this.saveKycPersonal(req, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_SELFIE)
  @ApiOperation({ summary: 'Save KYC Step 2: Live Profile Selfie' })
  async saveKycSelfie(@Req() req: Request, @Body() dto: KycStepSelfieDto) {
    const user = req.user as any;
    const data = await this.driversService.saveKycSelfie(user.id, dto);
    return {
      message: 'Profile selfie saved successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_SELFIE)
  async updateKycSelfie(@Req() req: Request, @Body() dto: KycStepSelfieDto) {
    return this.saveKycSelfie(req, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_DOCUMENT)
  @ApiOperation({ summary: 'Save KYC Step 3: Core Document (driving_licence, identity_card, pan_card, police_clearance)' })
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
  async updateKycDocument(
    @Req() req: Request,
    @Param('type') type: string,
    @Body() dto: KycStepDocumentDto,
  ) {
    return this.saveKycDocument(req, type, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_STEP_NOMINEE)
  @ApiOperation({ summary: 'Save KYC Step 4: Nominee Details' })
  async saveKycNominee(@Req() req: Request, @Body() dto: KycStepNomineeDto) {
    const user = req.user as any;
    const data = await this.driversService.saveKycNominee(user.id, dto);
    return {
      message: 'Nominee details saved successfully',
      data,
    };
  }

  @Put(DRIVERS_ROUTES.KYC_STEP_NOMINEE)
  async updateKycNominee(@Req() req: Request, @Body() dto: KycStepNomineeDto) {
    return this.saveKycNominee(req, dto);
  }

  @Post(DRIVERS_ROUTES.KYC_SUBMIT)
  @ApiOperation({ summary: 'Submit KYC for Admin Verification (strictly checks PCC & mandatory documents)' })
  async submitKyc(@Req() req: Request) {
    const user = req.user as any;
    const data = await this.driversService.submitKyc(user.id);
    return {
      message: 'KYC submitted successfully and is now under review',
      data,
    };
  }

  @Get(DRIVERS_ROUTES.KYC_PINCODE)
  @ApiOperation({ summary: 'Lookup Indian postal PIN code location with backend proxy & caching' })
  async lookupPincode(@Param('pincode') pincode: string) {
    const data = await this.driversService.lookupPincode(pincode);
    return {
      message: 'Postal PIN code resolved successfully',
      data,
    };
  }

  // ==========================================
  // DRIVER APP: AVAILABILITY & SHIFT CALENDAR
  // ==========================================

  @Get(DRIVERS_ROUTES.AVAILABILITY)
  @ApiOperation({ summary: 'Get driver availability calendar slots' })
  async getAvailability(
    @Req() req: Request,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const user = req.user as any;
    const data = await this.driversService.getAvailability(user.id, startDate, endDate);
    return {
      message: 'Driver availability slots retrieved',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.AVAILABILITY)
  @ApiOperation({ summary: 'Create driver availability shift slot' })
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
  @ApiOperation({ summary: 'Update driver availability shift slot' })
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
  @ApiOperation({ summary: 'Delete driver availability shift slot' })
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

  // ==========================================
  // ADMIN PORTAL: KYC VERIFICATION ENDPOINTS
  // ==========================================

  @Get(DRIVERS_ROUTES.ADMIN_KYC_QUEUE)
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Admin: Get pending KYC queue' })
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
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Admin: Get driver KYC dossier with signed document viewing URLs' })
  async getAdminKycDossier(@Param('id', ParseIntPipe) id: number) {
    const data = await this.driversService.getAdminKycDossier(id);
    return {
      message: 'Driver dossier retrieved successfully',
      data,
    };
  }

  @Post(DRIVERS_ROUTES.ADMIN_KYC_APPROVE)
  @Roles('admin')
  @ApiOperation({ summary: 'Admin: Approve driver KYC and activate account' })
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
  @ApiOperation({ summary: 'Admin: Reject driver KYC with structured feedback' })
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

  // ==========================================
  // PUSH NOTIFICATIONS
  // ==========================================

  @Post(DRIVERS_ROUTES.PUSH_TOKEN)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Driver: Register Expo push notification token' })
  async savePushToken(@Req() req: Request, @Body() dto: SavePushTokenDto) {
    const user = req.user as any;
    await this.driversService.savePushToken(user.id, dto.expo_push_token);
    return { message: 'Push token registered successfully' };
  }
}

