import { Module } from '@nestjs/common';
import { DriversController } from './controller/drivers.controller';
import { DriversService } from './service/drivers.service';
import { DriversRepository } from './repository/drivers.repository';
import { StorageService } from '../../shared/storage/storage.service';
import { R2StorageService } from '../../shared/storage/r2-storage.service';
import { GeoModule } from '../geo/geo.module';
import { PushNotificationService } from '../../shared/notifications/push.service';

@Module({
  imports: [GeoModule],
  controllers: [DriversController],
  providers: [DriversService, DriversRepository, StorageService, R2StorageService, PushNotificationService],
  exports: [DriversService, DriversRepository, R2StorageService, PushNotificationService],
})
export class DriversModule {}

