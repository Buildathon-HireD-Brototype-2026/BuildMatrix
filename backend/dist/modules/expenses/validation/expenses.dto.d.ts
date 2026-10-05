export declare class CreateExpenseDto {
    trip_id: number;
    expense_type: 'toll' | 'parking' | 'fuel' | 'other';
    amount: number;
    description?: string;
    receipt_url?: string;
}
