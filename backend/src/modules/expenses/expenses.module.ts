import { Module } from '@nestjs/common';
import { ExpensesController } from './controller/expenses.controller';
import { ExpensesService } from './service/expenses.service';
import { ExpensesRepository } from './repository/expenses.repository';

@Module({
  controllers: [ExpensesController],
  providers: [ExpensesService, ExpensesRepository],
  exports: [ExpensesService, ExpensesRepository],
})
export class ExpensesModule {}
