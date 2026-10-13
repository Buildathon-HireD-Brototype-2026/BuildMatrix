import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GeoService, PincodeLookupResult } from './geo.service';
import { PlacesService, PlaceSuggestion } from './places.service';
import { PlacesAutocompleteQueryDto } from './dto/places-autocomplete.dto';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import { Roles } from '../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../shared/utils/response.util';

@ApiTags('Geo')
@Controller('geo')
export class GeoController {
  constructor(
    private readonly geoService: GeoService,
    private readonly placesService: PlacesService,
  ) {}

  /**
   * GET /api/v1/geo/pincode/:pincode
   * India postal PIN code lookup with multi-tier caching
   */
  @Get('pincode/:pincode')
  @ApiOperation({
    summary: 'Lookup Indian postal PIN code location',
    description: 'Returns State, District, and Localities with high-speed multi-tier caching.',
  })
  @ApiParam({ name: 'pincode', example: '682017', description: '6-digit Indian Postal PIN code' })
  @ApiResponse({ status: 200, description: 'Location resolved successfully' })
  async lookupPincode(@Param('pincode') pincode: string): Promise<{ message: string; data: PincodeLookupResult }> {
    const data = await this.geoService.lookupPincode(pincode);
    return { message: 'Postal PIN code resolved successfully', data };
  }

  /**
   * GET /api/v1/geo/places/autocomplete
   * Typeahead — needs a generous throttle (60 req/60s per IP) since
   * the frontend fires on every debounced keystroke.
   * The global ThrottlerGuard limit (10/60s) is too tight for this endpoint.
   */
  @Get('places/autocomplete')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'manager', 'partner')
  @Throttle({ default: { ttl: 60000, limit: 60 } })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Address autocomplete via Google Places (server-side proxy)',
    description:
      'Proxies Google Places Autocomplete server-side. The API key is never sent to the client. ' +
      'Requires JWT authentication (partner or admin role). Pass a stable UUID sessiontoken per search session to reduce Google billing costs.',
  })
  @ApiQuery({ name: 'input', required: true, description: 'Partial address string', example: '42 MG Road' })
  @ApiQuery({ name: 'sessiontoken', required: false, description: 'UUID v4 session token for billing grouping' })
  @ApiQuery({ name: 'country', required: false, description: 'ISO 3166-1 alpha-2 country code', example: 'in' })
  @ApiResponse({ status: 200, description: 'Suggestions returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized — JWT required' })
  @ApiResponse({ status: 503, description: 'API key not configured' })
  async placesAutocomplete(@Query() query: PlacesAutocompleteQueryDto): Promise<{
    success: true;
    message: string;
    data: PlaceSuggestion[];
  }> {
    const suggestions = await this.placesService.autocomplete(
      query.input,
      query.sessiontoken,
      query.country,
    );
    return ResponseUtil.success(suggestions, 'Address suggestions retrieved');
  }
}
