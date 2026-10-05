import { Module } from '@nestjs/common';
import { PayrollController } from './controller/payroll.controller';
import { PayrollService } from './service/payroll.service';
import { PayrollRepository } from './repository/payroll.repository';

@Module({
  controllers: [PayrollController],
  providers: [PayrollService, PayrollRepository],
  exports: [PayrollService, PayrollRepository],
})
export class PayrollModule {}
