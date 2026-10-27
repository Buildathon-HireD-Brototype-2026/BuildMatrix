import { Module } from '@nestjs/common';
import { CompaniesController } from './controller/companies.controller';
import { CompaniesService } from './service/companies.service';
import { CompaniesRepository } from './repository/companies.repository';
import { StorageService } from '../../shared/storage/storage.service';
import { AuditModule } from '../../shared/audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [CompaniesController],
  providers: [CompaniesService, CompaniesRepository, StorageService],
  exports: [CompaniesService, CompaniesRepository],
})
export class CompaniesModule {}
