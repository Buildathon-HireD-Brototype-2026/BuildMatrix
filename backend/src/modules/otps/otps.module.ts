import { Module } from '@nestjs/common';
import { OtpsController } from './controller/otps.controller';
import { OtpsService } from './service/otps.service';
import { OtpsRepository } from './repository/otps.repository';
import { SmsModule } from '../../shared/sms/sms.module';

@Module({
  imports: [SmsModule],
  controllers: [OtpsController],
  providers: [OtpsService, OtpsRepository],
  exports: [OtpsService, OtpsRepository, SmsModule],
})
export class OtpsModule {}
