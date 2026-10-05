import { ExpensesService } from '../service/expenses.service';
import { CreateExpenseDto } from '../validation/expenses.dto';
export declare class ExpensesController {
    private readonly expensesService;
    constructor(expensesService: ExpensesService);
    getExpensesByTrip(tripId: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/expenses.model").TripExpense[];
    }>;
    logExpense(dto: CreateExpenseDto): Promise<{
        message: "Trip expense recorded successfully";
        data: import("../model/expenses.model").TripExpense;
    }>;
}
