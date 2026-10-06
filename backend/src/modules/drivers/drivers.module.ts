import { Module } from '@nestjs/common';
import { DriversController } from './controller/drivers.controller';
import { DriversService } from './service/drivers.service';
import { DriversRepository } from './repository/drivers.repository';
import { StorageService } from '../../shared/storage/storage.service';

@Module({
  controllers: [DriversController],
  providers: [DriversService, DriversRepository, StorageService],
  exports: [DriversService, DriversRepository],
})
export class DriversModule {}

