import { Module } from '@nestjs/common';
import { OrdersController } from './controller/orders.controller';
import { CompanyOrdersController } from './controller/company-orders.controller';
import { OrdersService } from './service/orders.service';
import { OrdersRepository } from './repository/orders.repository';
import { TripsModule } from '../trips/trips.module';
import { CompaniesModule } from '../companies/companies.module';
import { MailModule } from '../../shared/mail/mail.module';

@Module({
  imports: [TripsModule, CompaniesModule, MailModule],
  controllers: [OrdersController, CompanyOrdersController],
  providers: [OrdersService, OrdersRepository],
  exports: [OrdersService, OrdersRepository],
})
export class OrdersModule {}
