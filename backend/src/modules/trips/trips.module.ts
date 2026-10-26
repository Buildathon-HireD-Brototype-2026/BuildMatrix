import { Module } from '@nestjs/common';
import { TripsController } from './controller/trips.controller';
import { TripsService } from './service/trips.service';
import { TripsRepository } from './repository/trips.repository';
import { OtpsModule } from '../otps/otps.module';

@Module({
  imports: [OtpsModule],
  controllers: [TripsController],
  providers: [TripsService, TripsRepository],
  exports: [TripsService, TripsRepository],
})
export class TripsModule {}
