export interface MonthlyStatement {
    id: number;
    company_id: number;
    month: number;
    year: number;
    total_trips: number;
    total_amount: number;
    total_expenses: number;
    net_amount: number;
    status: 'draft' | 'pending_second_verification' | 'verified' | 'sent';
    created_at: Date;
    updated_at: Date;
}
export interface StatementVerification {
    id: number;
    statement_id: number;
    verified_by: number;
    status: 'approved' | 'rejected';
    comments?: string;
    verified_at: Date;
}
