import { Module } from '@nestjs/common';
import { InvoicesController } from './controller/invoices.controller';
import { CompanyStatementsController } from './controller/company-statements.controller';
import { CompanyInvoicesController } from './controller/company-invoices.controller';
import { InvoicesService } from './service/invoices.service';
import { InvoicesRepository } from './repository/invoices.repository';
import { MailModule } from '../../shared/mail/mail.module';
import { StorageModule } from '../../shared/storage/storage.module';
import { AuditModule } from '../../shared/audit/audit.module';

@Module({
  imports: [MailModule, StorageModule, AuditModule],
  controllers: [InvoicesController, CompanyStatementsController, CompanyInvoicesController],
  providers: [InvoicesService, InvoicesRepository],
  exports: [InvoicesService, InvoicesRepository],
})
export class InvoicesModule {}
