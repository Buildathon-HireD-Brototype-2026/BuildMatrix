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

  async getCompanyStatements(companyId: number): Promise<MonthlyStatement[]> {
    return this.invoicesRepository.findByCompanyId(companyId);
  }

  async getStatementDetails(id: number): Promise<any> {
    const details = await this.invoicesRepository.findStatementDetails(id);
    if (!details) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.INVOICES.NOT_FOUND,
      });
    }
    return details;
  }

  async consolidateStatement(companyId: number, month: number, year: number): Promise<MonthlyStatement> {
    const statement = await this.invoicesRepository.consolidateStatement(companyId, month, year);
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

    if (existingVerifications.some((v) => v.verified_by === adminUserId)) {
      this.logger.warn(
        `[Invoice Verification Failure] Admin User ${adminUserId} denied dual verification on Statement ${statementId}`,
      );
      throw new BadRequestException({
        code: ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
        message: MESSAGES.INVOICES.SAME_ADMIN_VERIFICATION_DENIED,
      });
    }

    const verification = await this.invoicesRepository.addVerification(
      statementId,
      adminUserId,
      dto.status,
      dto.comments,
    );

    let nextStatus = statement.status;
    if (existingVerifications.length === 0) {
      nextStatus = 'pending_second_verification';
    } else if (existingVerifications.length === 1 && dto.status === 'approved') {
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
