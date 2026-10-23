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

    const isCreator = Boolean(
      currentAdminId && statement.created_by && Number(statement.created_by) === Number(currentAdminId)
    );
    const hasVerified = Boolean(
      currentAdminId && verifications.some((v) => Number(v.verified_by) === Number(currentAdminId))
    );
    const isAlreadyVerified = statement.status === 'verified' || statement.status === 'sent';

    let canVerify = true;
    let restrictionReason: string | undefined = undefined;

    if (isCreator) {
      canVerify = false;
      restrictionReason =
        'The statement creator cannot verify their own statement. Dual-admin verification requires a different administrator.';
    } else if (hasVerified) {
      canVerify = false;
      restrictionReason =
        'You have already verified this statement. Dual-admin policy requires the second verification to be performed by a different administrator.';
    } else if (isAlreadyVerified) {
      canVerify = false;
      restrictionReason = 'This statement has already received dual-admin approval and is fully verified.';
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

    // Rule 1: Creator restriction - The admin who created the statement must not verify their own statement
    if (statement.created_by && Number(statement.created_by) === Number(adminUserId)) {
      this.logger.warn(
        `[Invoice Verification Denied] Admin User ${adminUserId} is the creator of Statement ${statementId} and cannot verify it`,
      );
      throw new BadRequestException({
        code: ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
        message: 'The statement creator cannot verify their own statement. Dual-admin verification requires a different administrator.',
      });
    }

    // Rule 2: Verifier restriction - Second verification must be performed by a different admin
    if (existingVerifications.some((v) => Number(v.verified_by) === Number(adminUserId))) {
      this.logger.warn(
        `[Invoice Verification Failure] Admin User ${adminUserId} denied dual verification on Statement ${statementId}`,
      );
      throw new BadRequestException({
        code: ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
        message: MESSAGES.INVOICES.SAME_ADMIN_VERIFICATION_DENIED,
      });
    }

    // Rule 3: Do not re-verify already finalized statements
    if (statement.status === 'verified' || statement.status === 'sent') {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Statement has already been dual-verified and approved.',
      });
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
    } else if (existingVerifications.length === 0) {
      nextStatus = 'pending_second_verification';
    } else if (existingVerifications.length >= 1 && dto.status === 'approved') {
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
