import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger, Optional } from '@nestjs/common';
import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification, Invoice, InvoiceItem } from '../model/invoices.model';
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

  async getCompanyStatements(rawCompanyId: unknown, onlyPublished = true): Promise<MonthlyStatement[]> {
    const companyId = this.requireCompanyId(rawCompanyId);
    return this.invoicesRepository.findByCompanyId(companyId, onlyPublished);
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
    const baseNumber = `INV-${statement.year}-${String(statement.id).padStart(4, '0')}`;
    const existing = await this.invoicesRepository.findInvoiceById(baseNumber);
    if (!existing) {
      return baseNumber;
    }
    const withMonth = `INV-${statement.year}${String(statement.month).padStart(2, '0')}-${String(statement.id).padStart(4, '0')}`;
    const existingWithMonth = await this.invoicesRepository.findInvoiceById(withMonth);
    if (!existingWithMonth) {
      return withMonth;
    }
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${baseNumber}-${randomSuffix}`;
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

    const items: Partial<InvoiceItem>[] = [
      {
        description: `${monthLabel} ${statement.year} Freight Dispatch Services (${statement.total_trips || 0} trips)`,
        quantity: 1,
        unit_price: subtotal,
        amount: subtotal,
      },
    ];

    if (expensesAmount > 0) {
      items.push({
        description: `${monthLabel} ${statement.year} Reimbursed Route Expenses & Surcharges`,
        quantity: 1,
        unit_price: expensesAmount,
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
    const id = Number(statementId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }

    const statement = await this.getStatementById(id);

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
}
