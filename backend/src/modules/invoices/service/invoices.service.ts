import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger, Optional } from '@nestjs/common';
import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification, Invoice } from '../model/invoices.model';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { MailService } from '../../../shared/mail/mail.service';

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(
    private readonly invoicesRepository: InvoicesRepository,
    @Optional() private readonly mailService?: MailService,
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

  async getStatementById(id: number): Promise<MonthlyStatement> {
    const statement = await this.invoicesRepository.findById(id);
    if (!statement) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }
    return statement;
  }

  async getCompanyStatements(rawCompanyId: unknown, onlyVerified = true): Promise<MonthlyStatement[]> {
    const companyId = this.requireCompanyId(rawCompanyId);
    return this.invoicesRepository.findByCompanyId(companyId, onlyVerified);
  }

  async getCompanyStatement(statementId: number | string, rawCompanyId: unknown): Promise<any> {
    const companyId = this.requireCompanyId(rawCompanyId);
    const id = Number(statementId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }

    const details = await this.invoicesRepository.findStatementDetails(id);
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

    if (details.status !== 'verified' && details.status !== 'sent') {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'Unverified statements cannot be accessed by company partners until dual-admin verification is complete.',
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
    return this.invoicesRepository.findInvoicesByCompanyId(companyId);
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
    };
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

    // Company Access Guard: Company partners can only view their own verified/sent statements
    if (requestingUser?.role === 'partner') {
      if (Number(details.company_id) !== Number(requestingUser.company_id)) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: MESSAGES.INVOICES.NOT_FOUND,
        });
      }
      if (details.status !== 'verified' && details.status !== 'sent') {
        throw new BadRequestException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'Unverified statements cannot be accessed by company partners until dual-admin verification is complete.',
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
    const isAlreadyVerified = statement.status === 'verified' || statement.status === 'sent';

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
  ): Promise<{ verification: StatementVerification; statement: MonthlyStatement }> {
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

    // Rule 3: Prevent re-verification of already verified / sent statements
    if (statement.status === 'verified' || statement.status === 'sent') {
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
      nextStatus = 'pending_second_verification';
    } else if (approvedVerifications.length >= 1 && dto.status === 'approved') {
      nextStatus = 'verified';
    }

    const updatedStatement = await this.invoicesRepository.updateStatementStatus(statementId, nextStatus);

    this.logger.log(
      `[Invoice Verification] Statement ${statementId} status updated to '${nextStatus}' by Admin User ${adminUserId} (Decision: ${dto.status})`,
    );

    return {
      verification,
      statement: updatedStatement || statement,
    };
  }
}
