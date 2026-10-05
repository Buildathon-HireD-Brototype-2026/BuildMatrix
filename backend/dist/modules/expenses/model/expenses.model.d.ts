export interface TripExpense {
    id: number;
    trip_id: number;
    expense_type: 'toll' | 'parking' | 'fuel' | 'other';
    amount: number;
    description?: string;
    receipt_url?: string;
    created_at: Date;
}
