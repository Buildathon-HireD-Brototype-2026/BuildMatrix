import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import { OrdersService } from '../service/orders.service';
import { TripsRepository } from '../../trips/repository/trips.repository';
import { CreateOrderDto, AcceptOrderDto, RejectOrderDto } from '../validation/orders.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { MESSAGES } from '../../../shared/constants/messages';
import { ORDERS_ROUTES } from '../routes/orders.routes';

/**
 * Admin / general-purpose Orders controller.
 * Mounted at both /api/v1/orders and /api/v1/admin/orders.
 * Separate from the company-facing controller (BE-201).
 */
@ApiTags('Orders (Admin)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([ORDERS_ROUTES.ROOT, ORDERS_ROUTES.ADMIN_ROOT])
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly tripsRepository: TripsRepository,
  ) {}

  /**
   * GET /api/v1/orders or /api/v1/admin/orders
   * List all orders across all companies (admin view).
   */
  @Get()
  @Roles('admin', 'manager')
  @ApiOperation({
    summary: 'List all orders (admin)',
    description: 'Returns every order across all companies. Restricted to admin and manager roles.',
  })
  @ApiResponse({ status: 200, description: 'Orders retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized — invalid or missing JWT' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getAllOrders(
    @Query('status') status?: string,
    @Query('source') source?: string,
    @Query('search') search?: string,
    @Query('sort') sort?: string,
  ) {
    const data = await this.ordersService.getAllOrders({ status, source, search, sort });
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * GET /api/v1/orders/:id or /api/v1/admin/orders/:id
   * Get a specific order by ID.
   */
  @Get(ORDERS_ROUTES.BY_ID)
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Get order by ID (admin)' })
  @ApiParam({ name: 'id', description: 'Order ID', example: 12 })
  @ApiResponse({ status: 200, description: 'Order retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrderById(@Param('id') id: string) {
    const data = await this.ordersService.getOrderById(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * GET /api/v1/admin/orders/:id/trip
   * Returns the linked trip with assigned driver details for a given order.
   */
  @Get(':id/trip')
  @Roles('admin', 'manager')
  @ApiOperation({ summary: 'Get linked trip + driver for an order (admin)' })
  @ApiParam({ name: 'id', description: 'Order ID or Reference Code', example: 'ORD-9K2M4X' })
  @ApiResponse({ status: 200, description: 'Trip retrieved successfully (null if not yet created)' })
  async getOrderTrip(@Param('id') id: string) {
    const trip = await this.tripsRepository.findByOrderIdWithDriver(id);
    return ResponseUtil.success(trip, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * POST /api/v1/orders or /api/v1/admin/orders
   * Create an order on behalf of a company (admin use).
   * For company-initiated orders use POST /api/v1/company/orders instead.
   */
  @Post()
  @Roles('admin', 'manager')
  @ApiOperation({
    summary: 'Create order (admin)',
    description:
      'Admin creates an order on behalf of a company. ' +
      'For company-self-service orders use POST /api/v1/company/orders.',
  })
  @ApiBody({ type: CreateOrderDto })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error or company not verified' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async createOrder(@Body() dto: CreateOrderDto) {
    const data = await this.ordersService.createOrder(dto);
    return ResponseUtil.success(data, MESSAGES.ORDERS.CREATED);
  }

  /**
   * POST /api/v1/orders/:id/accept or /api/v1/admin/orders/:id/accept
   * Admin accepts an order and creates the linked trip.
   * Optionally assigns a driver at accept time.
   */
  @Post(ORDERS_ROUTES.ACCEPT)
  @Roles('admin', 'manager')
  @ApiOperation({
    summary: 'Accept order & create trip (admin/BE-202)',
    description:
      "Accepts a 'received' order, transitions it to 'accepted', and auto-creates a trip record. " +
      'If driver_id is provided the trip is immediately assigned; otherwise it is unassigned.',
  })
  @ApiParam({ name: 'id', description: 'Order ID or Reference Code to accept', example: 'ORD-9K2M4X' })
  @ApiBody({ type: AcceptOrderDto })
  @ApiResponse({ status: 201, description: 'Order accepted and trip created' })
  @ApiResponse({ status: 400, description: 'Order is not in received status' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async acceptOrder(
    @Param('id') id: string,
    @Body() dto: AcceptOrderDto,
  ) {
    const data = await this.ordersService.acceptOrder(id, dto);
    return ResponseUtil.success(data, MESSAGES.ORDERS.ACCEPTED);
  }

  /**
   * POST /api/v1/orders/:id/reject or /api/v1/admin/orders/:id/reject
   * Admin rejects an order with a structured reason.
   */
  @Post(ORDERS_ROUTES.REJECT)
  @Roles('admin', 'manager')
  @ApiOperation({
    summary: 'Reject order (admin/BE-202)',
    description:
      "Rejects a 'received' order with a mandatory reason. " +
      'The rejection is recorded along with the admin user ID.',
  })
  @ApiParam({ name: 'id', description: 'Order ID or Reference Code to reject', example: 'ORD-9K2M4X' })
  @ApiBody({ type: RejectOrderDto })
  @ApiResponse({ status: 200, description: 'Order rejected successfully' })
  @ApiResponse({ status: 400, description: 'Order is not in received status' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async rejectOrder(
    @Param('id') id: string,
    @Body() dto: RejectOrderDto,
    @Req() req: any,
  ) {
    const rejectedBy = dto.rejected_by ?? req?.user?.id ?? null;
    const data = await this.ordersService.rejectOrder(id, {
      ...dto,
      rejected_by: rejectedBy,
    });
    return ResponseUtil.success(data, MESSAGES.ORDERS.REJECTED);
  }
}
