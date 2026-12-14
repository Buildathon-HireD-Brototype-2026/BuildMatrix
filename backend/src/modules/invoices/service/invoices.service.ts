import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger, Optional } from '@nestjs/common';
import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification, Invoice, InvoiceItem } from '../model/invoices.model';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { StorageService } from '../../../shared/storage/storage.service';
import { MAX_FILE_SIZE } from '../../../config/upload.config';
import { isAllowedExtension, isDangerousExtension, sanitizeOriginalFilename } from '../../../shared/utils/file-validation.util';
import { SubmitPaymentProofDto, VerifyPaymentDto } from '../validation/invoices.dto';
import { MailService } from '../../../shared/mail/mail.service';
import { generateReferenceCode } from '../../../shared/utils/reference-code.util';
import { AuditService } from '../../../shared/audit/audit.service';

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(
    private readonly invoicesRepository: InvoicesRepository,
    @Optional() private readonly mailService?: MailService,
    @Optional() private readonly storageService?: StorageService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  requireCompanyId(companyId: unknown): number {
    const id = Number(companyId);
    if ((typeof companyId !== 'number' && typeof companyId !== 'string') || !Number.isSafeInteger(id) || id <= 0) {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'A company account is required to access company financial records.',
      });
    }
    return id;
  }

  async getAllStatements(): Promise<MonthlyStatement[]> {
    return this.invoicesRepository.findAll();
  }

  async getStatementById(id: number | string): Promise<MonthlyStatement> {
    const statement = await this.invoicesRepository.findById(id);
    if (!statement) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }
    return statement;
  }

  async getCompanyStatements(rawCompanyId: unknown, onlyPublished = true): Promise<MonthlyStatement[]> {
    const companyId = this.requireCompanyId(rawCompanyId);
    return this.invoicesRepository.findByCompanyId(companyId, onlyPublished);
  }

  async getCompanyStatement(statementId: number | string, rawCompanyId: unknown): Promise<any> {
    const companyId = this.requireCompanyId(rawCompanyId);
    const details = await this.invoicesRepository.findStatementDetails(Number(statementId));
    if (!details) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }

    if (Number(details.company_id) !== Number(companyId)) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }

    if (details.status !== 'published' && details.status !== 'sent') {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Published statement not found for your company.',
      });
    }

    if (details.trips && Array.isArray(details.trips)) {
      details.trips = details.trips.map((t: any) => this.sanitizeTripForCompany(t));
    }

    return details;
  }

  async getCompanyStatementTrips(statementId: number | string, rawCompanyId: unknown): Promise<any[]> {
    const statement = await this.getCompanyStatement(statementId, rawCompanyId);
    return statement.trips || [];
  }

  async getCompanyInvoices(rawCompanyId: unknown): Promise<Invoice[]> {
    const companyId = this.requireCompanyId(rawCompanyId);
    const invoices = await this.invoicesRepository.findInvoicesByCompanyId(companyId);
    return invoices.map((inv) => ({
      ...inv,
      company: {
        id: Number(inv.company_id),
        name: inv.company_name || `Company #${inv.company_id}`,
        email: inv.company_email,
        phone: inv.company_phone,
        address: inv.company_address,
      },
    }));
  }

  async getCompanyInvoice(invoiceId: number | string, rawCompanyId: unknown): Promise<any> {
    const companyId = this.requireCompanyId(rawCompanyId);
    const invoice = await this.invoicesRepository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    if (Number(invoice.company_id) !== Number(companyId)) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    let statement = null;
    if ((invoice as any).statement_id) {
      try {
        const stmt = await this.invoicesRepository.findById(Number((invoice as any).statement_id));
        if (stmt) {
          statement = {
            id: stmt.id,
            statement_number: stmt.statement_number,
            month: stmt.month,
            year: stmt.year,
            status: stmt.status,
            total_amount: stmt.total_amount,
            net_amount: stmt.net_amount,
            total_trips: stmt.total_trips,
          };
        }
      } catch {
        // Fallback gracefully
      }
    }

    return {
      ...invoice,
      statement,
      company: {
        id: Number(invoice.company_id),
        name: invoice.company_name || `Company #${invoice.company_id}`,
        email: invoice.company_email,
        phone: invoice.company_phone,
        address: invoice.company_address,
      },
    };
  }


  async recordPaymentSubmission(
    invoiceId: number | string,
    rawCompanyId: unknown,
    dto: SubmitPaymentProofDto,
    file?: Express.Multer.File,
  ): Promise<any> {
    const companyId = this.requireCompanyId(rawCompanyId);
    const invoice = await this.invoicesRepository.findInvoiceById(invoiceId);

    if (!invoice) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    if (Number(invoice.company_id) !== Number(companyId)) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    if (invoice.payment_status === 'paid') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Payment has already been marked as paid for this invoice.',
      });
    }

    let receiptUrl: string | null = (invoice as any).payment_receipt_url || null;
    let receiptName: string | null = (invoice as any).payment_receipt_name || null;
    let receiptPath: string | null = (invoice as any).payment_receipt_path || null;

    if (file) {
      const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
      if (isDangerousExtension(file.originalname) || !isAllowedExtension(file.originalname)) {
        await this.cleanupTempFile(file.path);
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: 'Invalid file format. Only PDF, JPG, and PNG files are allowed.',
        });
      }

      if (file.size > MAX_FILE_SIZE) {
        await this.cleanupTempFile(file.path);
        throw new BadRequestException({
          code: ERROR_CODES.FILE_TOO_LARGE,
          message: 'Receipt file exceeds the 5MB maximum file size limit.',
        });
      }

      let diskStoredName = `${crypto.randomUUID()}.${ext}`;
      if (this.storageService) {
        diskStoredName = await this.storageService.storeFile(file.path, file.originalname);
      } else {
        const uploadDir = path.resolve(process.cwd(), 'uploads', 'invoices');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        const destPath = path.join(uploadDir, diskStoredName);
        await fs.promises.copyFile(file.path, destPath);
        await this.cleanupTempFile(file.path);
      }

      receiptUrl = `/api/v1/company/invoices/${invoice.id}/receipt`;
      receiptName = file.originalname;
      receiptPath = diskStoredName;
    }

    const updated = await this.invoicesRepository.recordPaymentSubmission(Number(invoice.id), {
      payment_reference: dto.utr_number,
      payment_method: dto.payment_method || 'Bank Transfer (NEFT/RTGS)',
      bank_name: dto.bank_name || null,
      payment_date: dto.payment_date,
      paid_amount: dto.paid_amount ? Number(dto.paid_amount) : Number(invoice.total_amount),
      payment_receipt_url: receiptUrl,
      payment_receipt_name: receiptName,
      payment_receipt_path: receiptPath,
      payment_notes: dto.payment_notes,
    });

    this.logger.log(`Payment proof submitted for Invoice ${invoice.invoice_number} (Company ${companyId}) - Ref: ${dto.utr_number}`);

    return {
      ...(updated || invoice),
      payment_status: 'in_progress',
      payment_reference: dto.utr_number,
      payment_method: dto.payment_method || 'Bank Transfer (NEFT/RTGS)',
      bank_name: dto.bank_name || null,
      payment_date: dto.payment_date,
      paid_amount: dto.paid_amount ? Number(dto.paid_amount) : Number(invoice.total_amount),
      payment_receipt_url: receiptUrl,
      payment_receipt_name: receiptName,
      payment_receipt_path: receiptPath,
      payment_notes: dto.payment_notes,
      company: {
        id: Number(invoice.company_id),
        name: invoice.company_name || `Company #${invoice.company_id}`,
        email: invoice.company_email,
        phone: invoice.company_phone,
        address: invoice.company_address,
      },
    };
  }

  async getPaymentReceiptFile(
    invoiceId: number | string,
    rawCompanyId: unknown,
  ): Promise<{ filePath: string; mimeType: string; originalFilename: string }> {
    const companyId = this.requireCompanyId(rawCompanyId);
    const invoice = await this.invoicesRepository.findInvoiceById(invoiceId);

    if (!invoice || Number(invoice.company_id) !== Number(companyId)) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    const receiptPath = (invoice as any).payment_receipt_path || (invoice as any).payment_receipt_name;
    const originalFilename = (invoice as any).payment_receipt_name || receiptPath || 'receipt';
    if (!receiptPath) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'No payment receipt on file for this invoice',
      });
    }

    let filePath: string | null = null;
    if (this.storageService) {
      filePath = this.storageService.getFilePath(receiptPath);
    }
    if (!filePath || !fs.existsSync(filePath)) {
      const fallbackPath = path.resolve(process.cwd(), 'uploads', 'invoices', receiptPath);
      if (fs.existsSync(fallbackPath)) {
        filePath = fallbackPath;
      }
    }
    if (!filePath || !fs.existsSync(filePath)) {
      const fallbackPath2 = path.resolve(process.cwd(), 'uploads', 'driver-documents', receiptPath);
      if (fs.existsSync(fallbackPath2)) {
        filePath = fallbackPath2;
      }
    }
    if (!filePath || !fs.existsSync(filePath)) {
      const altName = (invoice as any).payment_receipt_name;
      if (altName && altName !== receiptPath) {
        const altPath = path.resolve(process.cwd(), 'uploads', 'invoices', altName);
        if (fs.existsSync(altPath)) {
          filePath = altPath;
        } else {
          const altPath2 = path.resolve(process.cwd(), 'uploads', 'driver-documents', altName);
          if (fs.existsSync(altPath2)) {
            filePath = altPath2;
          }
        }
      }
    }

    if (!filePath || !fs.existsSync(filePath)) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Receipt file not found on disk',
      });
    }

    const ext = path.extname(originalFilename || receiptPath).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };

    return {
      filePath,
      mimeType: mimeMap[ext] || 'application/octet-stream',
      originalFilename,
    };
  }

  private async cleanupTempFile(filePath?: string): Promise<void> {
    if (!filePath) return;
    try {
      await fs.promises.unlink(filePath).catch(() => {});
    } catch {
      // ignore
    }
  }

  private sanitizeTripForCompany(trip: any): any {
    const clone = { ...trip };
    delete clone.driver_phone;
    delete clone.driver_license_number;
    delete clone.driver_license_expiry;
    delete clone.driver_address;
    delete clone.driver_snapshot;
    return clone;
  }

  async getStatementDetails(id: number, requestingUser?: any): Promise<any> {
    const details = await this.invoicesRepository.findStatementDetails(id);
    if (!details) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }

    // Company Access Guard: Company partners can only view their own published statements
    if (requestingUser?.role === 'partner') {
      if (Number(details.company_id) !== Number(requestingUser.company_id)) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: MESSAGES.INVOICES.NOT_FOUND,
        });
      }
      if (details.status !== 'published') {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: 'Published statement not found for your company.',
        });
      }
    }

    return details;
  }

  async getVerificationDetails(statementId: number, currentAdminId?: number): Promise<any> {
    const statement = await this.getStatementById(statementId);
    const verifications = await this.invoicesRepository.findVerifications(statementId);
    const approvedVerifications = verifications.filter((v) => v.status === 'approved');

    const isCreator = Boolean(
      currentAdminId && statement.created_by && Number(statement.created_by) === Number(currentAdminId)
    );
    const hasVerified = Boolean(
      currentAdminId && verifications.some((v) => Number(v.verified_by) === Number(currentAdminId))
    );
    const isAlreadyVerified = statement.status === 'verified' || statement.status === 'published' || statement.status === 'sent';

    const latestVerification = verifications.length > 0 ? verifications[verifications.length - 1] : null;
    const isRejected = statement.status === 'draft' && latestVerification?.status === 'rejected';

    let canVerify = false;
    let restrictionReason: string | undefined = undefined;
    let currentStep: 'creator_signoff' | 'second_admin_verification' | 'rejected_revision' | 'completed' = 'creator_signoff';

    if (isAlreadyVerified) {
      currentStep = 'completed';
      canVerify = false;
      restrictionReason = 'This statement has already received dual-admin approval and is fully verified.';
    } else if (isRejected) {
      currentStep = 'rejected_revision';
      canVerify = false;
      restrictionReason = `Statement was rejected during audit review by ${latestVerification?.verifier_name || 'Admin #' + latestVerification?.verified_by}: "${latestVerification?.comments}". Please make necessary adjustments and re-generate the statement.`;
    } else if (approvedVerifications.length === 0) {
      currentStep = 'creator_signoff';
      if (isCreator) {
        canVerify = true;
      } else {
        canVerify = false;
        restrictionReason =
          `Awaiting Creator Sign-Off. The administrator who created/consolidated this statement (${statement.creator_name || 'Admin #' + statement.created_by}) must review and approve it first.`;
      }
    } else if (approvedVerifications.length === 1) {
      currentStep = 'second_admin_verification';
      if (isCreator) {
        canVerify = false;
        restrictionReason =
          'You have already approved this statement as Creator. Dual-admin policy requires the second verification to be signed off by a different administrator.';
      } else if (hasVerified) {
        canVerify = false;
        restrictionReason = 'You have already submitted a verification decision for this statement.';
      } else {
        canVerify = true;
      }
    }

    return {
      statement,
      creator: statement.created_by
        ? {
            id: Number(statement.created_by),
            name: statement.creator_name || `Admin #${statement.created_by}`,
            email: statement.creator_email || 'admin@hired.com',
          }
        : null,
      current_status: statement.status,
      current_step: currentStep,
      is_rejected: isRejected,
      rejection_details: isRejected && latestVerification
        ? {
            rejected_by: Number(latestVerification.verified_by),
            verifier_name: latestVerification.verifier_name || `Admin #${latestVerification.verified_by}`,
            comments: latestVerification.comments,
            verified_at: latestVerification.verified_at,
          }
        : null,
      verifications,
      can_verify: canVerify,
      restriction_reason: restrictionReason,
      is_creator: isCreator,
      has_verified: hasVerified,
    };
  }

  async consolidateStatement(companyId: number, month: number, year: number, createdBy?: number): Promise<MonthlyStatement> {
    const existing = await this.invoicesRepository.findByCompanyAndPeriod(companyId, month, year);
    if (existing && ['pending_second_verification', 'verified', 'published', 'sent'].includes(existing.status)) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Statement has already been verified or published and cannot be re-generated.',
      });
    }
    const statement = await this.invoicesRepository.consolidateStatement(companyId, month, year, createdBy);
    this.logger.log(
      `[Statement Consolidation] Consolidated statement ID ${statement.id} for Company ${companyId} (${month}/${year}) - Trips: ${statement.total_trips}, Net: ₹${statement.net_amount}`,
    );
    return statement;
  }

  async generateInvoice(dto: GenerateInvoiceDto): Promise<MonthlyStatement> {
    const statement = await this.invoicesRepository.createStatement(dto);
    this.logger.log(
      `[Invoice Generation] Created monthly statement ID ${statement.id} for Company ${dto.company_id} (${dto.month}/${dto.year})`,
    );
    return statement;
  }

  async verifyInvoice(
    statementId: number,
    adminUserId: number,
    dto: VerifyInvoiceDto,
  ): Promise<{ verification: StatementVerification; statement: MonthlyStatement; invoice?: Invoice | null }> {
    const statement = await this.getStatementById(statementId);
    const existingVerifications = await this.invoicesRepository.findVerifications(statementId);
    const approvedVerifications = existingVerifications.filter((v) => v.status === 'approved');

    // Rule 1: Mandatory rejection reason
    if (dto.status === 'rejected') {
      if (!dto.comments || dto.comments.trim().length < 5) {
        throw new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'A detailed reason (at least 5 characters) is required when rejecting a statement.',
        });
      }
    }

    // Rule 2: Prevent duplicate verification by same user
    if (existingVerifications.some((v) => Number(v.verified_by) === Number(adminUserId))) {
      this.logger.warn(
        `[Invoice Verification Duplicate] Admin User ${adminUserId} already submitted a verification decision for Statement ${statementId}`,
      );
      throw new BadRequestException({
        code: ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
        message: 'You have already submitted a verification decision for this statement.',
      });
    }

    // Rule 3: Prevent re-verification of already verified / published / sent statements
    if (statement.status === 'verified' || statement.status === 'published' || statement.status === 'sent') {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Statement has already received dual-admin approval and is fully verified.',
      });
    }

    // Rule 4: Step 1 (Creator Approval) - Must be approved by statement creator
    if (approvedVerifications.length === 0) {
      if (statement.created_by && Number(statement.created_by) !== Number(adminUserId)) {
        this.logger.warn(
          `[Invoice Verification Denied] Admin User ${adminUserId} is not the creator of Statement ${statementId} (Created by ${statement.created_by})`,
        );
        throw new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message:
            `The initial statement verification must be performed by the statement creator (${statement.creator_name || 'Admin #' + statement.created_by}).`,
        });
      }
    } else if (approvedVerifications.length === 1) {
      // Rule 5: Step 2 (Second Admin Verification) - Must be approved by a DIFFERENT administrator
      if (statement.created_by && Number(statement.created_by) === Number(adminUserId)) {
        this.logger.warn(
          `[Invoice Verification Denied] Admin User ${adminUserId} is the creator of Statement ${statementId} and cannot perform second verification`,
        );
        throw new BadRequestException({
          code: ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
          message:
            'Dual-admin policy requires the second verification to be performed by a different administrator (segregation of duties).',
        });
      }
    }

    const verification = await this.invoicesRepository.addVerification(
      statementId,
      adminUserId,
      dto.status,
      dto.comments,
    );

    let nextStatus: MonthlyStatement['status'] = statement.status;
    if (dto.status === 'rejected') {
      nextStatus = 'draft';

      // Send email notification to Admin 1 (Creator)
      const creatorEmail = statement.creator_email || 'partner@apexlogistics.com';
      if (creatorEmail && this.mailService) {
        const verifierName = verification.verifier_name || `Admin #${adminUserId}`;
        this.mailService
          .sendStatementRejectionEmail(creatorEmail, {
            statementId,
            companyName: statement.company_name || `Company #${statement.company_id}`,
            creatorName: statement.creator_name || 'Administrator',
            rejectedByName: verifierName,
            month: statement.month,
            year: statement.year,
            netAmount: statement.net_amount,
            rejectionReason: dto.comments.trim(),
          })
          .catch((err) => {
            this.logger.error(`Failed to send statement rejection email: ${err.message}`);
          });
      }
    } else if (approvedVerifications.length === 0 && dto.status === 'approved') {
      nextStatus = 'pending_verification';
    } else if (approvedVerifications.length >= 1 && dto.status === 'approved') {
      nextStatus = 'verified';
    }

    const updatedStatement = await this.invoicesRepository.updateStatementStatus(statementId, nextStatus);

    this.logger.log(
      `[Invoice Verification] Statement ${statementId} status updated to '${nextStatus}' by Admin User ${adminUserId} (Decision: ${dto.status})`,
    );

    if (this.auditService) {
      await this.auditService.log({
        userId: adminUserId,
        action: dto.status === 'approved' ? 'STATEMENT_VERIFIED' : 'STATEMENT_REJECTED',
        entityType: 'statement',
        entityId: Number(statementId),
        previousValue: { status: statement.status },
        newValue: { status: nextStatus, decision: dto.status },
        metadata: {
          statement_number: statement.statement_number,
          company_id: statement.company_id,
          company_name: statement.company_name,
          comments: dto.comments || null,
          step: approvedVerifications.length === 0 ? 1 : 2,
        },
      });
    }

    let invoice: Invoice | null = null;
    if (nextStatus === 'verified') {
      try {
        invoice = await this.autoGenerateInvoiceForStatement(statementId);
      } catch (err: any) {
        this.logger.error(
          `[Auto-Invoice] Error generating invoice for verified statement ${statementId}: ${err.message}`,
          err.stack,
        );
      }
    }

    return {
      verification,
      statement: updatedStatement || statement,
      ...(invoice ? { invoice } : {}),
    };
  }

  async getConfiguredBillingDueDays(): Promise<number> {
    const val = await this.invoicesRepository.getSystemSetting('billing_invoice_due_days');
    if (val) {
      const parsed = parseInt(val, 10);
      if (Number.isSafeInteger(parsed) && parsed >= 0) {
        return parsed;
      }
    }
    return 14;
  }

  formatDateYMD(d: Date): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  async generateUniqueInvoiceNumber(statement: MonthlyStatement): Promise<string> {
    const year = statement.year || new Date().getFullYear();
    for (let attempts = 0; attempts < 10; attempts++) {
      const code = generateReferenceCode('', 6);
      const invoiceNumber = `INV-${year}-${code}`;
      const existing = await this.invoicesRepository.findInvoiceById(invoiceNumber);
      if (!existing) {
        return invoiceNumber;
      }
    }
    return `INV-${year}-${Date.now().toString(36).toUpperCase()}`;
  }

  async autoGenerateInvoiceForStatement(statementId: number): Promise<Invoice | null> {
    // 1. Check if invoice already exists for this statement (Duplicate prevention)
    const existing = await this.invoicesRepository.findInvoiceByStatementId(statementId);
    if (existing) {
      this.logger.log(
        `[Auto-Invoice] Statement ${statementId} already has associated Invoice ${existing.invoice_number} (ID ${existing.id}). Skipping duplicate generation.`,
      );
      return existing;
    }

    const statement = await this.invoicesRepository.findById(statementId);
    if (!statement) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }

    // Rule: An invoice is generated automatically only after the statement has completed all required verification steps.
    // No invoice is generated for pending, rejected, or incompletely verified statements.
    if (statement.status !== 'verified' && statement.status !== 'sent' && statement.status !== 'published') {
      this.logger.warn(
        `[Auto-Invoice] Statement ${statementId} has status '${statement.status}'. Invoices can only be generated for fully verified statements.`,
      );
      return null;
    }

    const invoiceNumber = await this.generateUniqueInvoiceNumber(statement);
    const now = new Date();
    const issueDate = this.formatDateYMD(now);
    const dueDays = await this.getConfiguredBillingDueDays();
    const dueDate = this.formatDateYMD(new Date(now.getTime() + dueDays * 24 * 60 * 60 * 1000));

    const monthNames = [
      '', 'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const monthLabel = monthNames[statement.month] || `Month ${statement.month}`;
    const subtotal = Number(statement.total_amount || 0);
    const expensesAmount = Number(statement.total_expenses || 0);
    const totalAmount = Number(statement.net_amount || (subtotal + expensesAmount));

    const tripsCount = Number(statement.total_trips || 0) || 1;
    const tripUnitPrice = tripsCount > 0 ? Number((subtotal / tripsCount).toFixed(2)) : subtotal;

    const items: Partial<InvoiceItem>[] = [
      {
        description: `${monthLabel} ${statement.year} Freight Dispatch Services (${tripsCount} trip${tripsCount === 1 ? '' : 's'})`,
        quantity: tripsCount,
        unit_price: tripUnitPrice,
        amount: subtotal,
      },
    ];

    if (expensesAmount > 0) {
      let expenseCount = 1;
      try {
        const countFromDb = await this.invoicesRepository.getStatementExpensesCount(statementId);
        if (countFromDb && countFromDb > 0) {
          expenseCount = countFromDb;
        }
      } catch {
        // Fallback to 1 if count lookup fails
      }

      const expUnitPrice = Number((expensesAmount / expenseCount).toFixed(2));
      items.push({
        description: `${monthLabel} ${statement.year} Reimbursed Route Expenses & Surcharges (${expenseCount} expense claim${expenseCount === 1 ? '' : 's'})`,
        quantity: expenseCount,
        unit_price: expUnitPrice,
        amount: expensesAmount,
      });
    }

    const invoiceData: Partial<Invoice> = {
      company_id: statement.company_id,
      statement_id: statement.id,
      invoice_number: invoiceNumber,
      issue_date: issueDate,
      due_date: dueDate,
      subtotal,
      tax_amount: expensesAmount,
      discount: 0,
      total_amount: totalAmount,
      payment_status: 'unpaid',
    };

    try {
      const created = await this.invoicesRepository.createInvoice(invoiceData, items);
      this.logger.log(
        `[Auto-Invoice] Successfully generated Invoice ${created.invoice_number} (ID ${created.id}) for verified Statement ${statementId} (Company ${statement.company_id})`,
      );
      return created;
    } catch (err: any) {
      // Handle unique constraint conflict under race conditions
      if (err.code === '23505') {
        const alreadyCreated = await this.invoicesRepository.findInvoiceByStatementId(statementId);
        if (alreadyCreated) {
          return alreadyCreated;
        }
      }
      throw err;
    }
  }

  async publishStatement(statementId: number | string, adminUserId?: number): Promise<MonthlyStatement> {
    const statement = await this.getStatementById(statementId);
    const id = statement.id;

    // Rejection rule: Already published
    if (statement.status === 'published' || statement.status === 'sent') {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Statement has already been published to the partner portal.',
      });
    }

    // Rejection rule: Must be verified before publishing
    if (statement.status !== 'verified') {
      this.logger.warn(
        `[Statement Publish Denied] Statement ${id} has status '${statement.status}' and cannot be published without dual-admin verification.`,
      );
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Only dual-verified statements can be published to the partner portal.',
      });
    }

    const publisherId = Number(adminUserId || 1);

    // Ownership rule: Segregation of duties - only the statement author/creator can publish to partner portal
    const creatorId = statement.created_by != null ? Number(statement.created_by) : 1;
    if (publisherId !== creatorId) {
      this.logger.warn(
        `[Statement Publish Denied] Admin User ${publisherId} is not the creator of Statement ${id} (created by ${statement.created_by}).`,
      );
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Only the statement creator (Author) is authorized to publish verified statements to the client portal.',
      });
    }
    const updated = await this.invoicesRepository.publishStatement(id, publisherId);
    const result = updated || {
      ...statement,
      status: 'published' as const,
      published_by: publisherId,
      published_at: new Date(),
    };

    // Emit audit log event (STATEMENT_PUBLISHED)
    this.logger.log(
      `[STATEMENT_PUBLISHED] Statement ${id} published by Admin User ${publisherId} for Company ${statement.company_id} (${statement.company_name || 'Company #' + statement.company_id})`,
    );

    // Trigger email notification to corporate partner
    const partnerEmail = statement.company_email;
    if (partnerEmail && this.mailService) {
      const portalUrl = `${process.env.B2B_PORTAL_URL || 'http://localhost:5174'}/billing/statements/${id}`;
      this.mailService
        .sendStatementPublishedEmail(partnerEmail, {
          statementId: id,
          statementNumber: `#STM-${String(id).padStart(4, '0')}`,
          companyName: statement.company_name || `Company #${statement.company_id}`,
          contactName: statement.company_contact_name || (statement as any).contact_name,
          month: statement.month,
          year: statement.year,
          totalTrips: Number(statement.total_trips || 0),
          totalFreightAmount: Number(statement.total_amount || 0),
          totalExpenses: Number(statement.total_expenses || 0),
          netPayableAmount: Number(statement.net_amount || 0),
          portalUrl,
        })
        .catch((err) => {
          this.logger.error(`Failed to send statement published email: ${err.message}`);
        });
    }

    return result;
  }

  async getAllTaxInvoices(filters?: { status?: string; search?: string }): Promise<{
    invoices: Invoice[];
    metrics: {
      total_invoiced_amount: number;
      total_invoices_count: number;
      pending_verification_count: number;
      paid_count: number;
      pending_count: number;
      overdue_count: number;
    };
  }> {
    const invoices = await this.invoicesRepository.findAllInvoices(filters);

    let totalInvoiced = 0;
    let pendingVerification = 0;
    let paid = 0;
    let pending = 0;
    let overdue = 0;

    for (const inv of invoices) {
      totalInvoiced += Number(inv.total_amount || 0);
      const st = (inv.payment_status || '').toLowerCase();
      if (st === 'payment_submitted' || st === 'in_progress') {
        pendingVerification++;
      } else if (st === 'paid') {
        paid++;
      } else if (st === 'overdue') {
        overdue++;
      } else {
        pending++;
      }
    }

    return {
      invoices,
      metrics: {
        total_invoiced_amount: totalInvoiced,
        total_invoices_count: invoices.length,
        pending_verification_count: pendingVerification,
        paid_count: paid,
        pending_count: pending,
        overdue_count: overdue,
      },
    };
  }

  async getTaxInvoiceById(invoiceId: string | number): Promise<Invoice> {
    const invoice = await this.invoicesRepository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }
    return invoice;
  }

  async getPaymentReceiptFileForAdmin(
    invoiceId: string | number,
  ): Promise<{ filePath: string; mimeType: string; originalFilename: string }> {
    const invoice = await this.invoicesRepository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    const receiptPath = (invoice as any).payment_receipt_path || (invoice as any).payment_receipt_name;
    const originalFilename = (invoice as any).payment_receipt_name || receiptPath || 'receipt';
    if (!receiptPath) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'No payment receipt on file for this invoice',
      });
    }

    let filePath: string | null = null;
    if (this.storageService) {
      filePath = this.storageService.getFilePath(receiptPath);
    }
    if (!filePath || !fs.existsSync(filePath)) {
      const fallbackPath = path.resolve(process.cwd(), 'uploads', 'invoices', receiptPath);
      if (fs.existsSync(fallbackPath)) {
        filePath = fallbackPath;
      }
    }
    if (!filePath || !fs.existsSync(filePath)) {
      const fallbackPath2 = path.resolve(process.cwd(), 'uploads', 'driver-documents', receiptPath);
      if (fs.existsSync(fallbackPath2)) {
        filePath = fallbackPath2;
      }
    }
    if (!filePath || !fs.existsSync(filePath)) {
      const altName = (invoice as any).payment_receipt_name;
      if (altName && altName !== receiptPath) {
        const altPath = path.resolve(process.cwd(), 'uploads', 'invoices', altName);
        if (fs.existsSync(altPath)) {
          filePath = altPath;
        } else {
          const altPath2 = path.resolve(process.cwd(), 'uploads', 'driver-documents', altName);
          if (fs.existsSync(altPath2)) {
            filePath = altPath2;
          }
        }
      }
    }

    if (!filePath || !fs.existsSync(filePath)) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Receipt file not found on disk',
      });
    }

    const ext = path.extname(originalFilename || receiptPath).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };

    return {
      filePath,
      mimeType: mimeMap[ext] || 'application/octet-stream',
      originalFilename,
    };
  }

  async verifyInvoicePayment(
    invoiceId: string | number,
    adminId: number,
    dto: VerifyPaymentDto,
  ): Promise<Invoice> {
    const invoice = await this.invoicesRepository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Invoice not found',
      });
    }

    if (dto.action === 'reject' && (!dto.notes || !dto.notes.trim())) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Rejection reason is required when rejecting payment proof.',
      });
    }

    if (invoice.payment_status === 'paid' && dto.action === 'approve') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Invoice is already marked as paid.',
      });
    }

    const updated = await this.invoicesRepository.verifyInvoicePayment(
      Number(invoice.id),
      adminId,
      dto.action,
      dto.notes?.trim(),
    );

    const actionText = dto.action === 'approve' ? 'approved' : 'rejected';
    this.logger.log(
      `[INVOICE_PAYMENT_${dto.action.toUpperCase()}] Invoice ${invoice.invoice_number} (ID ${invoice.id}) payment proof was ${actionText} by Admin User ${adminId}. Notes: "${dto.notes || 'N/A'}"`,
    );

    if (this.auditService) {
      await this.auditService.log({
        userId: adminId,
        action: dto.action === 'approve' ? 'INVOICE_PAYMENT_VERIFIED' : 'INVOICE_PAYMENT_REJECTED',
        entityType: 'invoice',
        entityId: Number(invoice.id),
        previousValue: { payment_status: invoice.payment_status },
        newValue: { payment_status: dto.action === 'approve' ? 'paid' : 'declined', decision: dto.action },
        metadata: {
          invoice_number: invoice.invoice_number,
          notes: dto.notes || null,
        },
      });
    }

    return updated || invoice;
  }

}
