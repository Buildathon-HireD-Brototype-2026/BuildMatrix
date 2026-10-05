import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification } from '../model/invoices.model';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class InvoicesService {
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

  async generateInvoice(dto: GenerateInvoiceDto): Promise<MonthlyStatement> {
    return this.invoicesRepository.createStatement(dto);
  }

  async verifyInvoice(
    statementId: number,
    adminUserId: number,
    dto: VerifyInvoiceDto,
  ): Promise<{ verification: StatementVerification; statement: MonthlyStatement }> {
    const statement = await this.getStatementById(statementId);
    const existingVerifications = await this.invoicesRepository.findVerifications(statementId);

    if (existingVerifications.some((v) => v.verified_by === adminUserId)) {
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

    return {
      verification,
      statement: updatedStatement || statement,
    };
  }
}
