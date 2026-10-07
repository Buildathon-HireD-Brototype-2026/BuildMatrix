import {
  Controller,
  Get,
  Post,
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
import { CreateDriverProfileDto, UploadDocumentDto } from '../validation/drivers.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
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
}

