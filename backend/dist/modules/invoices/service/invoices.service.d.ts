import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification } from '../model/invoices.model';
import { GenerateInvoiceDto, VerifyInvoiceDto } from '../validation/invoices.dto';
export declare class InvoicesService {
    private readonly invoicesRepository;
    constructor(invoicesRepository: InvoicesRepository);
    getAllStatements(): Promise<MonthlyStatement[]>;
    getStatementById(id: number): Promise<MonthlyStatement>;
    generateInvoice(dto: GenerateInvoiceDto): Promise<MonthlyStatement>;
    verifyInvoice(statementId: number, adminUserId: number, dto: VerifyInvoiceDto): Promise<{
        verification: StatementVerification;
        statement: MonthlyStatement;
    }>;
}
