import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
  Optional,
} from '@nestjs/common';
import { CompaniesRepository } from '../repository/companies.repository';
import { Company, CompanyDocument } from '../model/companies.model';
import {
  CreateCompanyDto,
  UpdateCompanyDto,
  UpdateCompanySplitDto,
  QueryCompanyDto,
  UploadCompanyDocumentDto,
  UpdateCompanyDocumentStatusDto,
} from '../validation/companies.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { StorageService } from '../../../shared/storage/storage.service';
import { AuditService } from '../../../shared/audit/audit.service';
import {
  isAllowedExtension,
  isAllowedMimeType,
  isDangerousExtension,
  isWithinSizeLimit,
  verifyFileSignature,
  sanitizeOriginalFilename,
} from '../../../shared/utils/file-validation.util';
import { MAX_FILE_SIZE } from '../../../config/upload.config';
import { PasswordUtil } from '../../../shared/utils/password.util';

@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);

  constructor(
    private readonly companiesRepository: CompaniesRepository,
    private readonly storageService: StorageService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  async getAllCompanies(query?: QueryCompanyDto): Promise<Company[]> {
    return this.companiesRepository.findAll(query?.status, query?.search);
  }

  async getCompanyById(id: number): Promise<Company> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    return company;
  }

  async createCompany(dto: CreateCompanyDto, adminUserId?: number): Promise<Company> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existingCompany = await this.companiesRepository.findByEmail(normalizedEmail);
    if (existingCompany) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: MESSAGES.COMPANIES.ALREADY_EXISTS,
      });
    }

    if (dto.password) {
      const existingUser = await this.companiesRepository.findUserByEmail(normalizedEmail);
      if (existingUser) {
        throw new ConflictException({
          code: ERROR_CODES.CONFLICT,
          message: 'A user account with this email address already exists.',
        });
      }
    }

    const driverShare = dto.driver_share_percent;
    const platformShare = dto.platform_share_percent ?? dto.company_share_percent;

    if (
      driverShare === undefined ||
      driverShare === null ||
      platformShare === undefined ||
      platformShare === null ||
      Number(driverShare) + Number(platformShare) !== 100
    ) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'The payout split is mandatory and driver_share_percent + platform_share_percent must exactly equal 100.',
      });
    }

    const company = await this.companiesRepository.create({
      status: dto.status || 'onboarding',
      ...dto,
      email: normalizedEmail,
      driver_share_percent: Number(driverShare),
      platform_share_percent: Number(platformShare),
      company_share_percent: Number(platformShare),
    });

    if (dto.password) {
      const passwordHash = await PasswordUtil.hash(dto.password);
      await this.companiesRepository.createPartnerUser({
        company_id: company.id,
        name: company.contact_name || company.name,
        email: normalizedEmail,
        phone: company.phone || null,
        password_hash: passwordHash,
      });
      this.logger.log(`[Company] Created partner user account for ${normalizedEmail} (Company ID: ${company.id})`);
    }

    if (this.auditService) {
      await this.auditService.log({
        userId: adminUserId ? Number(adminUserId) : null,
        action: 'COMPANY_CREATED',
        entityType: 'company',
        entityId: Number(company.id),
        previousValue: null,
        newValue: {
          name: company.name,
          email: company.email,
          status: company.status,
          contact_name: company.contact_name,
          phone: company.phone,
          address: company.address,
          driver_share_percent: company.driver_share_percent,
          company_share_percent: company.company_share_percent,
          platform_share_percent: company.platform_share_percent,
        },
        metadata: {
          company_name: company.name,
          contact_name: company.contact_name,
        },
      });
    }

    return company;
  }

  async updateSplit(id: number, dto: UpdateCompanySplitDto, adminUserId?: number): Promise<Company> {
    const existing = await this.getCompanyById(id);

    const platformShare = dto.platform_share_percent ?? dto.company_share_percent;
    if (platformShare === undefined || dto.driver_share_percent + platformShare !== 100) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.VALIDATION.PERCENTAGE_OUT_OF_BOUNDS,
      });
    }

    const updated = await this.companiesRepository.updateSplit(
      id,
      dto.driver_share_percent,
      platformShare,
    );

    if (!updated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }

    if (this.auditService) {
      await this.auditService.log({
        userId: adminUserId || null,
        action: 'COMPANY_SPLIT_UPDATED',
        entityType: 'company',
        entityId: Number(id),
        previousValue: {
          driver_share_percent: Number(existing.driver_share_percent),
          platform_share_percent: Number(existing.platform_share_percent ?? existing.company_share_percent ?? 70),
        },
        newValue: {
          driver_share_percent: Number(updated.driver_share_percent),
          platform_share_percent: Number(updated.platform_share_percent ?? updated.company_share_percent ?? platformShare),
        },
        metadata: {
          company_name: updated.name,
        },
      });
    }

    return updated;
  }

  async updateCompany(id: number, dto: UpdateCompanyDto, adminUserId?: number): Promise<Company> {
    const existing = await this.getCompanyById(id);

    if (dto.email) {
      const normalizedEmail = dto.email.trim().toLowerCase();
      const existingCompany = await this.companiesRepository.findByEmail(normalizedEmail);
      if (existingCompany && Number(existingCompany.id) !== Number(id)) {
        throw new ConflictException({
          code: ERROR_CODES.CONFLICT,
          message: MESSAGES.COMPANIES.ALREADY_EXISTS,
        });
      }
    }

    const updatePlatformShare = dto.platform_share_percent ?? dto.company_share_percent;
    const newDriverShare = dto.driver_share_percent !== undefined ? Number(dto.driver_share_percent) : Number(existing.driver_share_percent);
    const newPlatformShare = updatePlatformShare !== undefined ? Number(updatePlatformShare) : Number(existing.platform_share_percent ?? existing.company_share_percent ?? (100 - newDriverShare));

    if (dto.driver_share_percent !== undefined || updatePlatformShare !== undefined) {
      if (newDriverShare + newPlatformShare !== 100) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: MESSAGES.VALIDATION.PERCENTAGE_OUT_OF_BOUNDS,
        });
      }
    }

    const updated = await this.companiesRepository.updateCompany(id, {
      ...dto,
      ...(dto.driver_share_percent !== undefined ? { driver_share_percent: newDriverShare } : {}),
      ...(updatePlatformShare !== undefined ? {
        platform_share_percent: newPlatformShare,
        company_share_percent: newPlatformShare,
      } : {}),
      ...(dto.email ? { email: dto.email.trim().toLowerCase() } : {}),
    });
    if (!updated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }

    // Audit split changes if updated through updateCompany
    if (
      this.auditService &&
      (dto.driver_share_percent !== undefined || updatePlatformShare !== undefined)
    ) {
      const oldDriver = Number(existing.driver_share_percent);
      const oldPlatform = Number(existing.platform_share_percent ?? existing.company_share_percent ?? 70);
      const newDriver = Number(updated.driver_share_percent);
      const newPlatform = Number(updated.platform_share_percent ?? updated.company_share_percent ?? 70);

      if (oldDriver !== newDriver || oldPlatform !== newPlatform) {
        await this.auditService.log({
          userId: adminUserId || null,
          action: 'COMPANY_SPLIT_UPDATED',
          entityType: 'company',
          entityId: Number(id),
          previousValue: {
            driver_share_percent: oldDriver,
            platform_share_percent: oldPlatform,
          },
          newValue: {
            driver_share_percent: newDriver,
            platform_share_percent: newPlatform,
          },
          metadata: {
            company_name: updated.name,
          },
        });
      }
    }

    if (dto.status && dto.status !== existing.status) {
      if (this.auditService) {
        await this.auditService.log({
          userId: adminUserId || null,
          action: 'COMPANY_STATUS_CHANGED',
          entityType: 'company',
          entityId: Number(id),
          previousValue: { status: existing.status },
          newValue: { status: dto.status },
          metadata: {
            company_name: updated.name,
          },
        });
      }
    }

    // General company details audit logging
    if (this.auditService) {
      const prevVals: Record<string, any> = {};
      const newVals: Record<string, any> = {};
      const metadataFields: string[] = ['name', 'contact_name', 'email', 'phone', 'address'];

      for (const field of metadataFields) {
        if (
          (dto as any)[field] !== undefined &&
          (existing as any)[field] !== (updated as any)[field]
        ) {
          prevVals[field] = (existing as any)[field];
          newVals[field] = (updated as any)[field];
        }
      }

      if (Object.keys(newVals).length > 0) {
        await this.auditService.log({
          userId: adminUserId ? Number(adminUserId) : null,
          action: 'COMPANY_UPDATED',
          entityType: 'company',
          entityId: Number(id),
          previousValue: prevVals,
          newValue: newVals,
          metadata: {
            company_name: updated.name,
            updated_fields: Object.keys(newVals),
          },
        });
      }
    }

    if (dto.status === 'suspended' || dto.status === 'inactive') {
      await this.companiesRepository.revokeRefreshTokensByCompanyId(id);
      this.logger.warn(`[Company Access Control] Company ID: ${id} status set to '${dto.status}'. All active refresh tokens revoked.`);
    }

    return updated;
  }

  async deleteCompany(id: number): Promise<Company> {
    const existing = await this.getCompanyById(id);

    const deactivated = await this.companiesRepository.deleteCompany(id);
    if (!deactivated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }

    if (this.auditService) {
      await this.auditService.log({
        userId: null,
        action: 'COMPANY_STATUS_CHANGED',
        entityType: 'company',
        entityId: Number(id),
        previousValue: { status: existing.status },
        newValue: { status: 'inactive' },
        metadata: {
          company_name: existing.name,
        },
      });
    }

    await this.companiesRepository.revokeRefreshTokensByCompanyId(id);
    this.logger.warn(`[Company Access Control] Company ID: ${id} deactivated. All active refresh tokens revoked.`);

    return deactivated;
  }

  private async cleanupTempFile(filePath: string): Promise<void> {
    try {
      await fs.promises.unlink(filePath);
    } catch {
      // Ignore if file was already removed
    }
  }

  /**
   * Retrieves all documents for a given company.
   */
  async getCompanyDocuments(companyId: number): Promise<CompanyDocument[]> {
    await this.getCompanyById(companyId);
    const documents = await this.companiesRepository.findDocumentsByCompanyId(companyId);

    // Return safe metadata without exposing internal filesystem paths
    return documents.map((doc) => ({
      ...doc,
      document_url: undefined,
      stored_filename: undefined,
    })) as CompanyDocument[];
  }

  /**
   * Uploads and stores a compliance document for a company.
   */
  async uploadCompanyDocument(
    companyId: number,
    dto: UploadCompanyDocumentDto,
    file: Express.Multer.File,
  ): Promise<CompanyDocument> {
    // 1. Verify company exists
    await this.getCompanyById(companyId);

    // 2. Validate file existence
    if (!file) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.DRIVERS.NO_FILE_PROVIDED,
      });
    }

    // Materialize in-memory file buffer to temporary file if path is not set
    if (!file.path && (file as any).buffer) {
      const tmpDir = path.resolve(process.cwd(), 'uploads', 'tmp');
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      const ext = path.extname(file.originalname || '').toLowerCase();
      file.path = path.join(tmpDir, `${crypto.randomUUID()}${ext}`);
      fs.writeFileSync(file.path, (file as any).buffer);
    }

    // 3. Prevent duplicate document of the same type for this company
    const existingDoc = await this.companiesRepository.findByType(companyId, dto.document_type);
    if (existingDoc) {
      await this.cleanupTempFile(file.path);
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: `A document of type '${dto.document_type}' already exists for this company. Please replace or delete the existing document.`,
      });
    }

    // 3. Check for dangerous / executable extensions
    if (isDangerousExtension(file.originalname)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.DANGEROUS_FILE,
        message: MESSAGES.DRIVERS.DANGEROUS_FILE_DETECTED,
      });
    }

    // 4. Validate allowed extension
    if (!isAllowedExtension(file.originalname)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.UNSUPPORTED_FILE_TYPE,
        message: MESSAGES.DRIVERS.UNSUPPORTED_FILE_TYPE,
      });
    }

    // 5. Validate MIME type
    if (!isAllowedMimeType(file.mimetype)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_MIME_TYPE,
        message: MESSAGES.DRIVERS.INVALID_MIME_TYPE,
      });
    }

    // 6. Validate file size
    if (!isWithinSizeLimit(file.size)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.FILE_TOO_LARGE,
        message: `${MESSAGES.DRIVERS.FILE_TOO_LARGE}. Maximum allowed: ${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB`,
      });
    }

    // 7. Verify file signature / magic bytes
    if (!verifyFileSignature(file.path, file.mimetype)) {
      await this.cleanupTempFile(file.path);
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_MIME_TYPE,
        message: MESSAGES.DRIVERS.INVALID_MIME_TYPE,
      });
    }

    // 8. Store file securely
    let storedFilename: string;
    try {
      storedFilename = await this.storageService.storeFile(file.path, file.originalname);
    } catch {
      throw new InternalServerErrorException({
        code: ERROR_CODES.STORAGE_FAILURE,
        message: MESSAGES.DRIVERS.STORAGE_FAILURE,
      });
    }

    // 10. Save document metadata
    try {
      const document = await this.companiesRepository.addDocument(companyId, {
        document_type: dto.document_type,
        document_url: storedFilename,
        original_filename: sanitizeOriginalFilename(file.originalname),
        stored_filename: storedFilename,
        mime_type: file.mimetype,
        file_size: file.size,
        expiry_date: dto.expiry_date,
        notes: dto.notes,
      });

      // Transition company to 'under_review' if it was in 'onboarding'
      const currentCompany = await this.companiesRepository.findById(companyId);
      if (currentCompany && currentCompany.status === 'onboarding') {
        await this.companiesRepository.updateCompany(companyId, { status: 'under_review' });
      }

      return {
        ...document,
        document_url: undefined,
        stored_filename: undefined,
      } as CompanyDocument;
    } catch (error) {
      await this.storageService.deleteFile(storedFilename);
      throw new InternalServerErrorException({
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'Failed to save company document metadata',
      });
    }
  }

  /**
   * Updates verification status (pending, verified, rejected) for a company document.
   */
  async updateDocumentStatus(
    companyId: number,
    documentId: number,
    dto: UpdateCompanyDocumentStatusDto,
  ): Promise<CompanyDocument> {
    await this.getCompanyById(companyId);

    const existing = await this.companiesRepository.findDocumentById(companyId, documentId);
    if (!existing) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.DOCUMENT_NOT_FOUND,
      });
    }

    // Enforce status lock: once marked 'verified', status cannot be modified
    if (existing.verification_status === 'verified' && dto.status !== 'verified') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Verified compliance documents are locked and cannot have their status modified.',
      });
    }

    // Mandatory rejection reason when rejecting a document
    if (dto.status === 'rejected' && (!dto.notes || !dto.notes.trim())) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'A rejection reason (notes) is required when rejecting a document.',
      });
    }

    const updated = await this.companiesRepository.updateDocumentStatus(
      companyId,
      documentId,
      dto.status,
      dto.notes,
    );

    // If document was verified, check if all uploaded documents for company are verified
    if (dto.status === 'verified') {
      const allDocs = await this.companiesRepository.findDocumentsByCompanyId(companyId);
      const allVerified = allDocs.length > 0 && allDocs.every((d) => d.verification_status === 'verified');
      if (allVerified) {
        await this.companiesRepository.updateCompany(companyId, { status: 'verified' });
      }
    }

    return {
      ...updated!,
      document_url: undefined,
      stored_filename: undefined,
    } as CompanyDocument;
  }

  /**
   * Submits company documents for review, moving status from 'onboarding' to 'under_review'.
   */
  async submitForReview(companyId: number): Promise<Company> {
    await this.getCompanyById(companyId);
    const docs = await this.companiesRepository.findDocumentsByCompanyId(companyId);
    if (!docs || docs.length === 0) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Please upload at least one compliance document before submitting for review.',
      });
    }
    const updated = await this.companiesRepository.updateCompany(companyId, { status: 'under_review' });
    return updated!;
  }

  /**
   * Admin approves company verification, transitioning status to 'verified'.
   */
  async verifyCompany(companyId: number): Promise<Company> {
    await this.getCompanyById(companyId);
    const updated = await this.companiesRepository.updateCompany(companyId, { status: 'verified' });
    return updated!;
  }

  /**
   * Prepares a company document for secure download by checking file existence.
   */
  async getDocumentForDownload(
    companyId: number,
    documentId: number,
  ): Promise<{ filePath: string; mimeType: string; originalFilename: string }> {
    await this.getCompanyById(companyId);

    const doc = await this.companiesRepository.findDocumentById(companyId, documentId);
    if (!doc) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.DOCUMENT_NOT_FOUND,
      });
    }

    if (!doc.stored_filename) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Document file not found',
      });
    }

    const exists = await this.storageService.fileExists(doc.stored_filename);
    if (!exists) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Document file not found on storage',
      });
    }

    return {
      filePath: this.storageService.getFilePath(doc.stored_filename),
      mimeType: doc.mime_type || 'application/octet-stream',
      originalFilename: doc.original_filename || 'document',
    };
  }

  /**
   * Deletes a company document and its stored file.
   */
  async deleteCompanyDocument(companyId: number, documentId: number): Promise<void> {
    await this.getCompanyById(companyId);

    const doc = await this.companiesRepository.findDocumentById(companyId, documentId);
    if (!doc) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.DOCUMENT_NOT_FOUND,
      });
    }

    if (doc.stored_filename) {
      await this.storageService.deleteFile(doc.stored_filename);
    }

    await this.companiesRepository.deleteDocument(companyId, documentId);
  }

  /**
   * Block / Suspend a company: sets status to 'suspended' and terminates all active sessions.
   */
  async blockCompany(id: number, adminUserId?: number): Promise<Company> {
    const existing = await this.getCompanyById(id);
    const updated = await this.companiesRepository.updateCompany(id, { status: 'suspended' });
    if (!updated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    await this.companiesRepository.revokeRefreshTokensByCompanyId(id);
    this.logger.warn(`[Company Access Control] Company ID: ${id} has been BLOCKED/SUSPENDED. Active sessions revoked.`);

    if (this.auditService) {
      await this.auditService.log({
        userId: adminUserId || null,
        action: 'COMPANY_STATUS_CHANGED',
        entityType: 'company',
        entityId: Number(id),
        previousValue: { status: existing.status },
        newValue: { status: 'suspended' },
        metadata: {
          company_name: updated.name,
        },
      });
    }

    return updated;
  }

  /**
   * Allow / Activate a company: restores status to 'active'.
   */
  async allowCompany(id: number, adminUserId?: number): Promise<Company> {
    const existing = await this.getCompanyById(id);
    const updated = await this.companiesRepository.updateCompany(id, { status: 'active' });
    if (!updated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    this.logger.log(`[Company Access Control] Company ID: ${id} has been ALLOWED/ACTIVATED.`);

    if (this.auditService) {
      await this.auditService.log({
        userId: adminUserId || null,
        action: 'COMPANY_STATUS_CHANGED',
        entityType: 'company',
        entityId: Number(id),
        previousValue: { status: existing.status },
        newValue: { status: 'active' },
        metadata: {
          company_name: updated.name,
        },
      });
    }

    return updated;
  }
}
