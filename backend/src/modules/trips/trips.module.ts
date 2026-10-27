import { Module } from '@nestjs/common';
import { TripsController } from './controller/trips.controller';
import { CompanyTripsController } from './controller/company-trips.controller';
import { TripsService } from './service/trips.service';
import { TripsRepository } from './repository/trips.repository';
import { OtpsModule } from '../otps/otps.module';
import { WalletModule } from '../wallet/wallet.module';
import { PayrollModule } from '../payroll/payroll.module';
import { AuditModule } from '../../shared/audit/audit.module';
import { R2StorageService } from '../../shared/storage/r2-storage.service';

@Module({
  imports: [OtpsModule, WalletModule, PayrollModule, AuditModule],
  controllers: [TripsController, CompanyTripsController],
  providers: [TripsService, TripsRepository, R2StorageService],
  exports: [TripsService, TripsRepository],
})
export class TripsModule {}
