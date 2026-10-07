import { Injectable, NotFoundException, BadRequestException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import * as fs from 'fs';
import { DriversRepository, DriverFullProfile } from '../repository/drivers.repository';
import { Driver, DriverDocument } from '../model/drivers.model';
import { CreateDriverProfileDto, UpdateDriverProfileDto, UploadDocumentDto } from '../validation/drivers.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { StorageService } from '../../../shared/storage/storage.service';
import {
  isAllowedExtension,
  isAllowedMimeType,
  isDangerousExtension,
  isWithinSizeLimit,
  verifyFileSignature,
  sanitizeOriginalFilename,
} from '../../../shared/utils/file-validation.util';
import { MAX_FILE_SIZE } from '../../../config/upload.config';

@Injectable()
export class DriversService {
  constructor(
    private readonly driversRepository: DriversRepository,
    private readonly storageService: StorageService,
  ) {}

  async getAllDrivers(): Promise<Driver[]> {
    return this.driversRepository.findAll();
  }

  async getDriverById(id: number): Promise<Driver> {
    const driver = await this.driversRepository.findById(id);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.DRIVERS.NOT_FOUND,
      });
    }
    return driver;
  }

  async getDriverByUserId(userId: number): Promise<Driver | null> {
    return this.driversRepository.findByUserId(userId);
  }

  async createDriver(dto: CreateDriverProfileDto): Promise<Driver> {
    return this.driversRepository.create(dto);
  }

  /**
   * Returns the full driver profile (users + drivers JOIN) for the authenticated driver.
   * Used by GET /api/v1/driver/profile.
   */
  async getMyProfile(userId: number): Promise<DriverFullProfile> {
    const profile = await this.driversRepository.findFullProfileByUserId(userId);
    if (!profile) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.DRIVERS.PROFILE_NOT_FOUND,
      });
    }
    return profile;
  }

  /**
   * Partially updates the authenticated driver's profile (name, dob, license fields).
   * Used by PATCH /api/v1/driver/profile.
   */
  async updateMyProfile(userId: number, dto: UpdateDriverProfileDto): Promise<DriverFullProfile> {
    // Ensure a driver record exists for this user before attempting an update
    const existing = await this.driversRepository.findByUserId(userId);
    if (!existing) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.DRIVERS.PROFILE_NOT_FOUND,
      });
    }

    const updated = await this.driversRepository.updateByUserId(
      userId,
      { name: dto.name },
      {
        date_of_birth: dto.date_of_birth,
        license_number: dto.license_number,
        license_expiry: dto.license_expiry,
        license_types: dto.license_types,
      },
    );

    if (!updated) {
      throw new InternalServerErrorException({
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'Failed to update driver profile',
      });
    }

    return updated;
  }

  /**
   * Securely uploads a driver document with comprehensive validation.
   * Enforces ownership: the authenticated user must own the driver profile.
   */
  async uploadDocument(
    driverId: number,
    dto: UploadDocumentDto,
    file: Express.Multer.File,
    authenticatedUserId: number,
    authenticatedUserRole: string,
  ): Promise<DriverDocument> {
    // 1. Verify driver exists
    const driver = await this.getDriverById(driverId);

    // 2. Authorization: driver can only upload to their own profile, admins can upload to any
    if (authenticatedUserRole !== 'admin' && driver.user_id !== authenticatedUserId) {
      throw new ForbiddenException({
        code: ERROR_CODES.DOCUMENT_ACCESS_DENIED,
        message: MESSAGES.DRIVERS.DOCUMENT_ACCESS_DENIED,
      });
    }

    // 3. Validate file exists
    if (!file) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.DRIVERS.NO_FILE_PROVIDED,
      });
    }

    // 4. Check for dangerous/executable file extensions
    if (isDangerousExtension(file.originalname)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.DANGEROUS_FILE,
        message: MESSAGES.DRIVERS.DANGEROUS_FILE_DETECTED,
      });
    }

    // 5. Validate file extension
    if (!isAllowedExtension(file.originalname)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
        message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
      });
    }

    // 6. Validate declared MIME type
    if (!isAllowedMimeType(file.mimetype)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_MIME_TYPE,
        message: MESSAGES.DRIVERS.INVALID_MIME_TYPE,
      });
    }

    // 7. Validate file size
    if (!isWithinSizeLimit(file.size)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.FILE_TOO_LARGE,
        message: `${MESSAGES.DRIVERS.FILE_TOO_LARGE}. Maximum allowed: ${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB`,
      });
    }

    // 8. Verify file content matches declared MIME type (magic bytes)
    if (!verifyFileSignature(file.path, file.mimetype)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_MIME_TYPE,
        message: MESSAGES.DRIVERS.INVALID_MIME_TYPE,
      });
    }

    // 9. Store file securely with UUID filename
    let storedFilename: string;
    try {
      storedFilename = await this.storageService.storeFile(file.path, file.originalname);
    } catch {
      throw new InternalServerErrorException({
        code: ERROR_CODES.STORAGE_FAILURE,
        message: MESSAGES.DRIVERS.STORAGE_FAILURE,
      });
    }

    // 10. Save document metadata to database
    try {
      const document = await this.driversRepository.addDocument(driverId, {
        document_type: dto.document_type,
        document_url: storedFilename,
        original_filename: sanitizeOriginalFilename(file.originalname),
        stored_filename: storedFilename,
        mime_type: file.mimetype,
        file_size: file.size,
        expiry_date: dto.expiry_date,
      });

      // Return safe metadata (no internal paths)
      return {
        ...document,
        document_url: undefined, // Don't expose storage details
        stored_filename: undefined, // Don't expose stored filename
      } as DriverDocument;
    } catch (error) {
      // Cleanup stored file on database failure
      await this.storageService.deleteFile(storedFilename);
      throw new InternalServerErrorException({
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'Failed to save document metadata',
      });
    }
  }

  /**
   * Retrieves documents for a driver. Enforces ownership or admin access.
   */
  async getDriverDocuments(
    driverId: number,
    authenticatedUserId: number,
    authenticatedUserRole: string,
  ): Promise<DriverDocument[]> {
    const driver = await this.getDriverById(driverId);

    // Authorization: driver can only view their own documents, admins can view any
    if (authenticatedUserRole !== 'admin' && driver.user_id !== authenticatedUserId) {
      throw new ForbiddenException({
        code: ERROR_CODES.DOCUMENT_ACCESS_DENIED,
        message: MESSAGES.DRIVERS.DOCUMENT_ACCESS_DENIED,
      });
    }

    const documents = await this.driversRepository.findDocuments(driverId);

    // Strip internal storage paths from response
    return documents.map((doc) => ({
      ...doc,
      document_url: undefined,
      stored_filename: undefined,
    })) as DriverDocument[];
  }

  /**
   * Retrieves a specific document for authenticated download.
   * Enforces ownership: only the owning driver or an admin can download.
   */
  async getDocumentForDownload(
    driverId: number,
    documentId: number,
    authenticatedUserId: number,
    authenticatedUserRole: string,
  ): Promise<{ filePath: string; mimeType: string; originalFilename: string }> {
    const driver = await this.getDriverById(driverId);

    // Authorization
    if (authenticatedUserRole !== 'admin' && driver.user_id !== authenticatedUserId) {
      throw new ForbiddenException({
        code: ERROR_CODES.DOCUMENT_ACCESS_DENIED,
        message: MESSAGES.DRIVERS.DOCUMENT_ACCESS_DENIED,
      });
    }

    const document = await this.driversRepository.findDocumentById(documentId);

    if (!document || document.driver_id !== driverId) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.DRIVERS.DOCUMENT_NOT_FOUND,
      });
    }

    const storedFilename = document.stored_filename || document.document_url;
    const filePath = this.storageService.getFilePath(storedFilename);

    const exists = await this.storageService.fileExists(storedFilename);
    if (!exists) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.DRIVERS.DOCUMENT_NOT_FOUND,
      });
    }

    return {
      filePath,
      mimeType: document.mime_type || 'application/octet-stream',
      originalFilename: document.original_filename || storedFilename,
    };
  }

  /**
   * Cleanup helper for removing temporary upload files on validation failure.
   */
  private async cleanupTempFile(filePath: string): Promise<void> {
    try {
      if (filePath) {
        await fs.promises.unlink(filePath);
      }
    } catch {
      // Silently ignore cleanup failures
    }
  }
}

