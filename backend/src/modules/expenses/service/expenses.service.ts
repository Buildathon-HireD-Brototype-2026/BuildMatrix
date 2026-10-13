import { Injectable } from '@nestjs/common';
import { ExpensesRepository } from '../repository/expenses.repository';
import { TripExpense } from '../model/expenses.model';
import { CreateExpenseDto } from '../validation/expenses.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly expensesRepository: ExpensesRepository) {}

  async getExpensesByTrip(tripId: number): Promise<TripExpense[]> {
    return this.expensesRepository.findByTripId(tripId);
  }

  async logExpense(dto: CreateExpenseDto): Promise<TripExpense> {
    return this.expensesRepository.create(dto);
  }
}
