import { Module } from '@nestjs/common';
import { TripsController } from './controller/trips.controller';
import { TripsService } from './service/trips.service';
import { TripsRepository } from './repository/trips.repository';
import { OtpsModule } from '../otps/otps.module';
import { WalletModule } from '../wallet/wallet.module';

@Module({
  imports: [OtpsModule, WalletModule],
  controllers: [TripsController],
  providers: [TripsService, TripsRepository],
  exports: [TripsService, TripsRepository],
})
export class TripsModule {}
