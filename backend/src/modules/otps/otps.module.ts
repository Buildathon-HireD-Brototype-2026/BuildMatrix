import { Module } from '@nestjs/common';
import { OtpsController } from './controller/otps.controller';
import { OtpsService } from './service/otps.service';
import { OtpsRepository } from './repository/otps.repository';

@Module({
  controllers: [OtpsController],
  providers: [OtpsService, OtpsRepository],
  exports: [OtpsService, OtpsRepository],
})
export class OtpsModule {}
