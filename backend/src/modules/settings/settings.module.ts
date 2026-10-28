import { Module } from '@nestjs/common';
import { SettingsController } from './controller/settings.controller';
import { SettingsService } from './service/settings.service';
import { SmsModule } from '../../shared/sms/sms.module';

@Module({
  imports: [SmsModule],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
