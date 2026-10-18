import { Controller, Get, Post, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse, ApiBearerAuth, ApiQuery, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GeoService } from '../service/geo.service';
import { PlacesService } from '../service/places.service';
import { RouteEstimationService } from '../service/route-estimation.service';
import { PlacesAutocompleteQueryDto, RouteEstimateDto } from '../validation/geo.dto';
import { PincodeLookupResult, PlaceSuggestion, RouteEstimate } from '../types/geo.types';
import { GEO_ROUTES } from '../routes/geo.routes';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../../shared/utils/response.util';

@ApiTags('Geo')
@Controller(GEO_ROUTES.ROOT)
export class GeoController {
  constructor(
    private readonly geoService: GeoService,
    private readonly placesService: PlacesService,
    private readonly routeService: RouteEstimationService,
  ) {}

  /**
   * GET /api/v1/geo/pincode/:pincode
   * India postal PIN code lookup with multi-tier caching
   */
  @Get(GEO_ROUTES.PINCODE)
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
  @Get(GEO_ROUTES.PLACES_AUTOCOMPLETE)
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

  /**
   * POST /api/v1/geo/estimate-route
   *
   * Geocodes pickup + drop via Nominatim, then calls OSRM to get real driving
   * distance (km) and duration (minutes). Result is cached 6h per address pair.
   * Read-only to the company — the admin decides the final trip amount.
   */
  @Post(GEO_ROUTES.ESTIMATE_ROUTE)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'manager', 'partner', 'driver')
  @Throttle({ default: { ttl: 60000, limit: 30 } })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Estimate driving distance and duration between two addresses',
    description:
      'Geocodes both addresses via Nominatim then calls OSRM for a real driving route. ' +
      'Falls back to straight-line Haversine × 1.3 if OSRM is unavailable. ' +
      'Results are cached 6 hours per address pair. ' +
      'Company partners get a read-only estimate — the admin sets the final trip amount.',
  })
  @ApiBody({ type: RouteEstimateDto })
  @ApiResponse({ status: 200, description: 'Route estimated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async estimateRoute(@Body() dto: RouteEstimateDto): Promise<{ success: true; message: string; data: RouteEstimate }> {
    const pickupCoords =
      dto.pickup_lat != null && dto.pickup_lon != null && !isNaN(dto.pickup_lat) && !isNaN(dto.pickup_lon)
        ? { lat: Number(dto.pickup_lat), lon: Number(dto.pickup_lon) }
        : null;
    const dropCoords =
      dto.drop_lat != null && dto.drop_lon != null && !isNaN(dto.drop_lat) && !isNaN(dto.drop_lon)
        ? { lat: Number(dto.drop_lat), lon: Number(dto.drop_lon) }
        : null;
    const data = await this.routeService.estimate(
      dto.pickup_location,
      dto.drop_location,
      pickupCoords,
      dropCoords,
    );
    return ResponseUtil.success(data, 'Route estimated successfully');
  }
}
