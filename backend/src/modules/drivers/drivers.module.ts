import { Module } from '@nestjs/common';
import { DriversController } from './controller/drivers.controller';
import { DriversService } from './service/drivers.service';
import { DriversRepository } from './repository/drivers.repository';

@Module({
  controllers: [DriversController],
  providers: [DriversService, DriversRepository],
  exports: [DriversService, DriversRepository],
})
export class DriversModule {}
