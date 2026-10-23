import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification } from '../model/invoices.model';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(private readonly invoicesRepository: InvoicesRepository) {}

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

  async getCompanyStatements(companyId: number, onlyVerified = false): Promise<MonthlyStatement[]> {
    return this.invoicesRepository.findByCompanyId(companyId, onlyVerified);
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

    let canVerify = false;
    let restrictionReason: string | undefined = undefined;
    let currentStep: 'creator_signoff' | 'second_admin_verification' | 'completed' = 'creator_signoff';

    if (isAlreadyVerified) {
      currentStep = 'completed';
      canVerify = false;
      restrictionReason = 'This statement has already received dual-admin approval and is fully verified.';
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

    // Rule 1: Prevent duplicate verification by same user
    if (existingVerifications.some((v) => Number(v.verified_by) === Number(adminUserId))) {
      this.logger.warn(
        `[Invoice Verification Duplicate] Admin User ${adminUserId} already submitted a verification decision for Statement ${statementId}`,
      );
      throw new BadRequestException({
        code: ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
        message: 'You have already submitted a verification decision for this statement.',
      });
    }

    // Rule 2: Prevent re-verification of already verified / sent statements
    if (statement.status === 'verified' || statement.status === 'sent') {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Statement has already received dual-admin approval and is fully verified.',
      });
    }

    // Rule 3: Step 1 (Creator Approval) - Must be approved by statement creator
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
      // Rule 4: Step 2 (Second Admin Verification) - Must be approved by a DIFFERENT administrator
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
