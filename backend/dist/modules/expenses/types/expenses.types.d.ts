export type ExpenseCategory = 'toll' | 'parking' | 'fuel' | 'other';
export interface TripExpenseSummary {
    tripId: number;
    totalExpenses: number;
    items: any[];
}
