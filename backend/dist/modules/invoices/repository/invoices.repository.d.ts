import { MonthlyStatement, StatementVerification } from '../model/invoices.model';
export declare class InvoicesRepository {
    findAll(): Promise<MonthlyStatement[]>;
    findById(id: number): Promise<MonthlyStatement | null>;
    findVerifications(statementId: number): Promise<StatementVerification[]>;
    createStatement(data: Partial<MonthlyStatement>): Promise<MonthlyStatement>;
    addVerification(statementId: number, userId: number, status: 'approved' | 'rejected', comments?: string): Promise<StatementVerification>;
    updateStatementStatus(id: number, status: string): Promise<MonthlyStatement | null>;
}
