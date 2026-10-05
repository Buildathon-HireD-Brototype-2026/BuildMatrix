import { TripExpense } from '../model/expenses.model';
export declare class ExpensesRepository {
    findByTripId(tripId: number): Promise<TripExpense[]>;
    create(data: Partial<TripExpense>): Promise<TripExpense>;
}
