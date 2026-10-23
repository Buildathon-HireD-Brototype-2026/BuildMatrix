import { Module } from '@nestjs/common';
import { InvoicesController } from './controller/invoices.controller';
import { InvoicesService } from './service/invoices.service';
import { InvoicesRepository } from './repository/invoices.repository';
import { MailModule } from '../../shared/mail/mail.module';

@Module({
  imports: [MailModule],
  controllers: [InvoicesController],
  providers: [InvoicesService, InvoicesRepository],
  exports: [InvoicesService, InvoicesRepository],
})
export class InvoicesModule {}
