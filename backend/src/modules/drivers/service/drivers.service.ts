import { Injectable, Optional, NotFoundException, BadRequestException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import * as fs from 'fs';
import { DriversRepository, DriverFullProfile } from '../repository/drivers.repository';
import { Driver, DriverDocument } from '../model/drivers.model';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';
import { GeoService } from '../../geo/service/geo.service';
import {
  CreateDriverProfileDto,
  UpdateDriverProfileDto,
  UploadDocumentDto,
  KycStepPersonalDto,
  KycStepSelfieDto,
  KycStepDocumentDto,
  KycStepNomineeDto,
  AdminApproveKycDto,
  AdminRejectKycDto,
  CreateAvailabilitySlotDto,
  UpdateAvailabilitySlotDto,
} from '../validation/drivers.dto';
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
import { PushNotificationService } from '../../../shared/notifications/push.service';
import { AuditService } from '../../../shared/audit/audit.service';

@Injectable()
export class DriversService {
  constructor(
    private readonly driversRepository: DriversRepository,
    private readonly storageService: StorageService,
    private readonly r2StorageService: R2StorageService,
    @Optional() private readonly geoService?: GeoService,
    @Optional() private readonly pushService?: PushNotificationService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  public getR2StorageService(): R2StorageService {
    return this.r2StorageService;
  }

  async getAllDrivers(status?: string, search?: string): Promise<any[]> {
    return this.driversRepository.findAllFleet(status, search);
  }

  async getAssignableDrivers(
    pickupPincode?: string,
    pickupDistrict?: string,
    pickupState?: string,
    scheduledDate?: string,
    scheduledTime?: string,
  ) {
    return this.driversRepository.findAllAssignable(
      pickupPincode,
      pickupDistrict,
      pickupState,
      scheduledDate,
      scheduledTime,
    );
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

  // ==========================================
  // KYC ONBOARDING & VERIFICATION METHODS
  // ==========================================

  /**
   * Driver: Get current KYC status, current step, saved drafts, and rejection notes.
   */
  async getKycState(userId: number) {
    const state = await this.driversRepository.getOrCreateKycStateByUserId(userId);

    // Convert document URLs to presigned view URLs so mobile can securely display previews
    if (state.selfie_url) {
      state.selfie_view_url = await this.r2StorageService.getPresignedViewUrl(state.selfie_url);
    }
    if (state.nominee_id_url) {
      state.nominee_id_view_url = await this.r2StorageService.getPresignedViewUrl(state.nominee_id_url);
    }
    if (state.documents && state.documents.length > 0) {
      for (const doc of state.documents) {
        if (doc.document_url) {
          doc.front_view_url = await this.r2StorageService.getPresignedViewUrl(doc.document_url);
        }
        if (doc.back_document_url) {
          doc.back_view_url = await this.r2StorageService.getPresignedViewUrl(doc.back_document_url);
        }
      }
    }

    return state;
  }

  /**
   * Driver: Get pre-signed PUT upload URL for direct client upload to R2
   */
  async getKycUploadUrl(userId: number, slot: string, mimeType?: string) {
    const driver = await this.driversRepository.findByUserId(userId);
    const driverId = driver ? driver.id : userId;
    return this.r2StorageService.getPresignedUploadUrl(slot, driverId, mimeType || 'image/jpeg');
  }

  /**
   * Driver: Save Step 1 (Personal details: DOB, gender, address)
   */
  async saveKycPersonal(userId: number, dto: KycStepPersonalDto) {
    // Normalize date_of_birth if in DD/MM/YYYY or DD-MM-YYYY format
    let normalizedDob = dto.date_of_birth;
    if (/^\d{2}[/-]\d{2}[/-]\d{4}$/.test(normalizedDob)) {
      const parts = normalizedDob.split(/[/-]/);
      normalizedDob = `${parts[2]}-${parts[1]}-${parts[0]}`;
    }

    // Validate age (minimum 18 years old)
    const birthDate = new Date(normalizedDob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    if (age < 18) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Driver must be at least 18 years of age to register.',
      });
    }

    // Process address: serialize if object, else string
    let finalAddress: string;
    if (typeof dto.address === 'object' && dto.address !== null) {
      finalAddress = JSON.stringify(dto.address);
    } else {
      finalAddress = String(dto.address || '').trim();
    }

    return this.driversRepository.saveKycPersonal(
      userId,
      normalizedDob,
      dto.gender,
      finalAddress,
      dto.name,
    );
  }

  /**
   * Driver: Save Step 2 (Profile selfie URL)
   */
  async saveKycSelfie(userId: number, dto: KycStepSelfieDto) {
    const selfieUrl = dto.selfie_url || dto.selfieUrl;
    if (!selfieUrl) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Selfie photo URL is required.',
      });
    }
    return this.driversRepository.saveKycSelfie(userId, selfieUrl);
  }

  /**
   * Driver: Save Step 3 (Core documents: DL, Aadhaar/Voter, PAN, PCC)
   */
  async saveKycDocument(userId: number, docType: string, dto: KycStepDocumentDto) {
    const allowedTypes = ['driving_licence', 'identity_card', 'pan_card', 'police_clearance'];
    if (!allowedTypes.includes(docType)) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Invalid document type '${docType}'. Must be one of: ${allowedTypes.join(', ')}`,
      });
    }

    const frontImageUrl = dto.front_image_url || dto.frontImageUrl;
    const documentNumber = dto.document_number || dto.documentNumber;

    if (docType === 'driving_licence' && !documentNumber) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Driving Licence number is required.',
      });
    }

    if (docType === 'police_clearance' && !frontImageUrl) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Police Clearance Certificate image/document is strictly required.',
      });
    }

    const normalizedDto = {
      ...dto,
      front_image_url: frontImageUrl || '',
      back_image_url: dto.back_image_url || dto.backImageUrl,
      document_number: documentNumber,
      expiry_date: dto.expiry_date || dto.expiryDate,
      issue_date: dto.issue_date || dto.issueDate,
      id_type: dto.id_type || dto.id_sub_type || dto.idSubType,
      license_types: dto.license_types || dto.licenseTypes,
    };

    return this.driversRepository.saveKycDocument(userId, docType, normalizedDto);
  }

  /**
   * Driver: Save Step 4 (Nominee details)
   */
  async saveKycNominee(userId: number, dto: KycStepNomineeDto) {
    const nomineeName = dto.nominee_name || dto.nomineeName;
    const nomineeRelation =
      dto.nominee_relation ||
      dto.nomineeRelation ||
      dto.nominee_relationship ||
      dto.nomineeRelationship;

    if (!nomineeName || !nomineeRelation) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Nominee name and relationship are required.',
      });
    }

    const normalizedDto = {
      nominee_name: nomineeName,
      nominee_relation: nomineeRelation,
      nominee_dob: dto.nominee_dob || dto.nomineeDob,
      nominee_id_type: dto.nominee_id_type || dto.nomineeIdType,
      nominee_id_url: dto.nominee_id_url || dto.nomineeIdUrl,
      nominee_id_number: dto.nominee_id_number || dto.nomineeIdNumber,
      nominee_phone: dto.nominee_phone || dto.nomineePhone,
    };

    return this.driversRepository.saveKycNominee(userId, normalizedDto);
  }

  /**
   * Driver: Step 5 Final Submit
   */
  async submitKyc(userId: number) {
    try {
      return await this.driversRepository.submitKyc(userId);
    } catch (error) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: error.message,
      });
    }
  }

  /**
   * Admin: List pending KYC queue
   */
  async getAdminKycQueue(page: number = 1, limit: number = 20) {
    return this.driversRepository.getAdminKycQueue(page, limit);
  }

  /**
   * Admin: Get complete driver dossier with presigned document URLs
   */
  async getAdminKycDossier(driverId: number) {
    const dossier = await this.driversRepository.getAdminKycDossier(driverId);
    if (!dossier) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }

    // Attach signed URLs for admin inspection
    if (dossier.selfie_url) {
      dossier.selfie_view_url = await this.r2StorageService.getPresignedViewUrl(dossier.selfie_url);
    }
    if (dossier.nominee_id_url) {
      dossier.nominee_id_view_url = await this.r2StorageService.getPresignedViewUrl(dossier.nominee_id_url);
    }
    if (dossier.documents && dossier.documents.length > 0) {
      for (const doc of dossier.documents) {
        if (doc.document_url) {
          doc.front_view_url = await this.r2StorageService.getPresignedViewUrl(doc.document_url);
        }
        if (doc.back_document_url) {
          doc.back_view_url = await this.r2StorageService.getPresignedViewUrl(doc.back_document_url);
        }
      }
    }

    return dossier;
  }

  /**
   * Admin: Approve driver KYC
   */
  async adminApproveKyc(driverId: number, adminId: number, _dto?: AdminApproveKycDto) {
    const dossier = await this.driversRepository.getAdminKycDossier(driverId);
    if (!dossier) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }
    const result = await this.driversRepository.adminApproveKyc(driverId, adminId);

    if (this.auditService) {
      await this.auditService.log({
        userId: adminId ? Number(adminId) : null,
        action: 'DRIVER_KYC_VERIFIED',
        entityType: 'driver',
        entityId: Number(driverId),
        previousValue: { kyc_status: dossier.kyc_status, status: dossier.status },
        newValue: { kyc_status: 'approved', status: 'active' },
        metadata: {
          driver_name: dossier.name,
          phone: dossier.phone,
        },
      });
    }

    // Fire push notification (non-blocking)
    if (this.pushService && dossier.expo_push_token) {
      this.pushService
        .sendKycApproved(dossier.expo_push_token, dossier.name || 'Driver')
        .catch((err) => console.warn('Push notification failed (approve):', err));
    }

    return result;
  }

  /**
   * Admin: Reject driver KYC with reason
   */
  async adminRejectKyc(driverId: number, adminId: number, dto: AdminRejectKycDto) {
    const dossier = await this.driversRepository.getAdminKycDossier(driverId);
    if (!dossier) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }
    const finalReason = dto.rejection_reason || dto.reason || 'Dossier did not pass verification.';
    const result = await this.driversRepository.adminRejectKyc(
      driverId,
      adminId,
      finalReason,
      dto.rejected_fields || [],
    );

    if (this.auditService) {
      await this.auditService.log({
        userId: adminId ? Number(adminId) : null,
        action: 'DRIVER_KYC_REJECTED',
        entityType: 'driver',
        entityId: Number(driverId),
        previousValue: { kyc_status: dossier.kyc_status },
        newValue: { kyc_status: 'rejected', rejection_reason: finalReason },
        metadata: {
          driver_name: dossier.name,
          phone: dossier.phone,
          rejection_reason: finalReason,
          rejected_fields: dto.rejected_fields || [],
        },
      });
    }

    // Fire push notification (non-blocking)
    if (this.pushService && dossier.expo_push_token) {
      this.pushService
        .sendKycRejected(dossier.expo_push_token, dossier.name || 'Driver', finalReason)
        .catch((err) => console.warn('Push notification failed (reject):', err));
    }

    return result;
  }

  /**
   * Admin: Block driver and immediately revoke active sessions
   */
  async blockDriver(driverId: number, reason?: string, adminId?: number) {
    const driver = await this.driversRepository.findById(driverId);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }
    const updated = await this.driversRepository.updateDriverStatus(driverId, 'blocked', reason);

    if (this.auditService) {
      await this.auditService.log({
        userId: adminId ? Number(adminId) : null,
        action: 'DRIVER_STATUS_CHANGED',
        entityType: 'driver',
        entityId: Number(driverId),
        previousValue: { status: driver.status },
        newValue: { status: 'blocked', reason },
        metadata: {
          driver_name: (driver as any).name || null,
          phone: (driver as any).phone || null,
          reason,
        },
      });
    }

    return updated;
  }

  /**
   * Admin: Allow / unblock driver
   */
  async allowDriver(driverId: number, adminId?: number) {
    const driver = await this.driversRepository.findById(driverId);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }
    const updated = await this.driversRepository.updateDriverStatus(driverId, 'active');

    if (this.auditService) {
      await this.auditService.log({
        userId: adminId ? Number(adminId) : null,
        action: 'DRIVER_STATUS_CHANGED',
        entityType: 'driver',
        entityId: Number(driverId),
        previousValue: { status: driver.status },
        newValue: { status: 'active' },
        metadata: {
          driver_name: (driver as any).name || null,
          phone: (driver as any).phone || null,
        },
      });
    }

    return updated;
  }

  /**
   * Driver: Save Expo push notification token
   */
  async savePushToken(userId: number, token: string): Promise<void> {
    if (!token || !token.startsWith('ExponentPushToken[')) {
      throw new BadRequestException('Invalid Expo push token format');
    }
    await this.driversRepository.savePushToken(userId, token);
  }

  /**
   * Driver KYC: Lookup postal PIN code using cached GeoService
   */
  async lookupPincode(pincode: string) {
    if (!this.geoService) {
      throw new BadRequestException('Geo postal service is not available');
    }
    return this.geoService.lookupPincode(pincode);
  }

  /**
   * Admin: Get daily driver roster combining shifts & booked trips.
   */
  async getRoster(dateStr?: string, district?: string, search?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const date = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim()) ? dateStr.trim() : today;
    return this.driversRepository.getRosterByDate(date, district, search);
  }

  /**
   * Admin: Get monthly calendar of shifts & trips for an individual driver.
   */
  async getDriverMonthlyCalendar(driverId: number, monthStr?: string) {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1;

    if (monthStr && /^\d{4}-\d{2}$/.test(monthStr.trim())) {
      const [y, m] = monthStr.trim().split('-').map(Number);
      if (y >= 2020 && y <= 2040 && m >= 1 && m <= 12) {
        year = y;
        month = m;
      }
    }

    return this.driversRepository.getDriverMonthlyCalendar(driverId, year, month);
  }

  /**
   * Driver / Admin: Retrieve calendar availability slots
   */
  async getAvailability(userId: number, startDate?: string, endDate?: string) {
    const driver = await this.driversRepository.findByUserId(userId);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }
    return this.driversRepository.findAvailabilitySlots(driver.id, startDate, endDate);
  }

  /**
   * Driver: Add or create a shift availability slot
   */
  async createAvailability(userId: number, dto: CreateAvailabilitySlotDto) {
    const driver = await this.driversRepository.findByUserId(userId);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }

    // Validate times: end_time > start_time
    if (dto.start_time >= dto.end_time) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'End time must be after start time',
      });
    }

    const status = dto.status || 'available';
    return this.driversRepository.createAvailabilitySlot(
      driver.id,
      dto.date,
      dto.start_time,
      dto.end_time,
      status,
      dto.notes,
    );
  }

  /**
   * Driver: Update availability slot
   */
  async updateAvailability(userId: number, slotId: number, dto: UpdateAvailabilitySlotDto) {
    const driver = await this.driversRepository.findByUserId(userId);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }

    const slot = await this.driversRepository.findAvailabilitySlotById(slotId);
    if (!slot) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Availability slot not found',
      });
    }

    if (Number(slot.driver_id) !== Number(driver.id)) {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Unauthorized access to availability slot',
      });
    }

    if (slot.status === 'booked' && dto.status && dto.status !== 'booked') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Cannot alter a booked dispatch shift slot',
      });
    }

    const startTime = dto.start_time || slot.start_time;
    const endTime = dto.end_time || slot.end_time;
    if (startTime >= endTime) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'End time must be after start time',
      });
    }

    return this.driversRepository.updateAvailabilitySlot(slotId, driver.id, dto);
  }

  /**
   * Driver: Delete availability slot
   */
  async deleteAvailability(userId: number, slotId: number) {
    const driver = await this.driversRepository.findByUserId(userId);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found',
      });
    }

    const slot = await this.driversRepository.findAvailabilitySlotById(slotId);
    if (!slot) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Availability slot not found',
      });
    }

    if (Number(slot.driver_id) !== Number(driver.id)) {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Unauthorized access to availability slot',
      });
    }

    if (slot.status === 'booked') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Cannot delete a booked dispatch shift slot',
      });
    }

    return this.driversRepository.deleteAvailabilitySlot(slotId, driver.id);
  }
}


