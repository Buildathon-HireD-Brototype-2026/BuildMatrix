import { Module } from '@nestjs/common';
import { GeoController } from './controller/geo.controller';
import { GeoService } from './service/geo.service';
import { PlacesService } from './service/places.service';
import { RouteEstimationService } from './service/route-estimation.service';
import { GeoRepository } from './repository/geo.repository';

@Module({
  controllers: [GeoController],
  providers: [GeoService, PlacesService, RouteEstimationService, GeoRepository],
  exports: [GeoService, PlacesService, RouteEstimationService, GeoRepository],
})
export class GeoModule {}
