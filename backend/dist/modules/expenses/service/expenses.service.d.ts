import { ExpensesRepository } from '../repository/expenses.repository';
import { TripExpense } from '../model/expenses.model';
import { CreateExpenseDto } from '../validation/expenses.dto';
export declare class ExpensesService {
    private readonly expensesRepository;
    constructor(expensesRepository: ExpensesRepository);
    getExpensesByTrip(tripId: number): Promise<TripExpense[]>;
    logExpense(dto: CreateExpenseDto): Promise<TripExpense>;
}
