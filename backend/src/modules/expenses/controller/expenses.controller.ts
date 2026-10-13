import { Controller, Get, Post, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ExpensesService } from '../service/expenses.service';
import { CreateExpenseDto } from '../validation/expenses.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { EXPENSES_ROUTES } from '../routes/expenses.routes';

@UseGuards(JwtAuthGuard)
@Controller([EXPENSES_ROUTES.ROOT, EXPENSES_ROUTES.ADMIN_ROOT])
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get(EXPENSES_ROUTES.TRIP_EXPENSES)
  async getExpensesByTrip(@Param('tripId', ParseIntPipe) tripId: number) {
    const data = await this.expensesService.getExpensesByTrip(tripId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  async logExpense(@Body() dto: CreateExpenseDto) {
    const data = await this.expensesService.logExpense(dto);
    return {
      message: MESSAGES.TRIPS.EXPENSE_LOGGED,
      data,
    };
  }
}
