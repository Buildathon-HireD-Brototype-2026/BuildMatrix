import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { GeoService, PincodeLookupResult } from './geo.service';

@ApiTags('Geo')
@Controller('geo')
export class GeoController {
  constructor(private readonly geoService: GeoService) {}

  @Get('pincode/:pincode')
  @ApiOperation({
    summary: 'Lookup Indian postal PIN code location with backend proxy & caching',
    description: 'Returns State, District, and Localities with high-speed multi-tier caching (memory + DB).',
  })
  @ApiParam({ name: 'pincode', example: '682017', description: '6-digit Indian Postal PIN code' })
  @ApiResponse({ status: 200, description: 'Location resolved successfully' })
  async lookupPincode(@Param('pincode') pincode: string): Promise<{
    message: string;
    data: PincodeLookupResult;
  }> {
    const data = await this.geoService.lookupPincode(pincode);
    return {
      message: 'Postal PIN code resolved successfully',
      data,
    };
  }
}
