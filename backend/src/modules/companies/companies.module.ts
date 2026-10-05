import { Module } from '@nestjs/common';
import { CompaniesController } from './controller/companies.controller';
import { CompaniesService } from './service/companies.service';
import { CompaniesRepository } from './repository/companies.repository';

@Module({
  controllers: [CompaniesController],
  providers: [CompaniesService, CompaniesRepository],
  exports: [CompaniesService, CompaniesRepository],
})
export class CompaniesModule {}
