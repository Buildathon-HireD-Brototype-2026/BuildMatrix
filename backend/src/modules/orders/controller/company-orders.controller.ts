import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { OrdersService } from '../service/orders.service';
import {
  CreateCompanyOrderDto,
  UpdateCompanyOrderDto,
  CancelCompanyOrderDto,
  ListCompanyOrdersQueryDto,
} from '../validation/orders.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { ResponseUtil } from '../../../shared/utils/response.util';
import { MESSAGES } from '../../../shared/constants/messages';
import { ORDERS_ROUTES } from '../routes/orders.routes';

/**
 * BE-201 — Company Order APIs
 * All endpoints require a company portal JWT (role = 'partner').
 * The company_id is extracted from the JWT payload — never from the request body.
 *
 * Routes mounted at: /api/v1/company/orders
 */
@ApiTags('Company Orders')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('partner')
@Controller(ORDERS_ROUTES.COMPANY_ROOT)
export class CompanyOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * POST /api/v1/company/orders
   * Create a new order. company_id is taken from JWT — not from body.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new order (company)',
    description:
      'Submit a new transport order. Requires a verified company account. ' +
      'Provide either `scheduled_at` (ISO8601) or both `requested_date` (YYYY-MM-DD) ' +
      'and `requested_time` (HH:MM).',
  })
  async createOrder(
    @Req() req: Request,
    @Body() dto: CreateCompanyOrderDto,
  ) {
    const user = req.user as { id: number; company_id?: number };
    const data = await this.ordersService.createCompanyOrder(user, dto);
    return ResponseUtil.success(data, MESSAGES.ORDERS.CREATED);
  }

  /**
   * GET /api/v1/company/orders
   * List orders belonging to the authenticated company.
   */
  @Get()
  @ApiOperation({
    summary: 'List company orders',
    description: 'Returns paginated orders for the authenticated company. Supports filtering by status and date range.',
  })
  @ApiQuery({ name: 'status', required: false, enum: ['received', 'accepted', 'rejected', 'cancelled'] })
  @ApiQuery({ name: 'from_date', required: false, example: '2026-10-01' })
  @ApiQuery({ name: 'to_date', required: false, example: '2026-10-31' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  async listOrders(
    @Req() req: Request,
    @Query() query: ListCompanyOrdersQueryDto,
  ) {
    const user = req.user as { id: number; company_id?: number };
    const result = await this.ordersService.listCompanyOrders(user, query);
    return ResponseUtil.success(result, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * GET /api/v1/company/orders/:orderId
   * Get details for a single order — must belong to the requesting company.
   */
  @Get(ORDERS_ROUTES.COMPANY_BY_ID)
  @ApiOperation({ summary: 'Get order details (company)' })
  @ApiParam({ name: 'orderId', description: 'Order ID or Reference Code', example: 'ORD-9K2M4X' })
  async getOrderById(
    @Req() req: Request,
    @Param('orderId') orderId: string,
  ) {
    const user = req.user as { id: number; company_id?: number };
    const data = await this.ordersService.getCompanyOrderById(user, orderId);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * PATCH /api/v1/company/orders/:orderId
   * Update an order that is still in 'received' status.
   * Accepted/rejected orders cannot be modified.
   */
  @Patch(ORDERS_ROUTES.COMPANY_BY_ID)
  @ApiOperation({
    summary: 'Update an order (company)',
    description:
      "Update permitted fields on an order. Only orders in 'received' status can be edited. " +
      'Once admin accepts or rejects the order, it is locked for edits.',
  })
  @ApiParam({ name: 'orderId', description: 'Order ID or Reference Code', example: 'ORD-9K2M4X' })
  async updateOrder(
    @Req() req: Request,
    @Param('orderId') orderId: string,
    @Body() dto: UpdateCompanyOrderDto,
  ) {
    const user = req.user as { id: number; company_id?: number };
    const data = await this.ordersService.updateCompanyOrder(user, orderId, dto);
    return ResponseUtil.success(data, 'Order updated successfully');
  }

  /**
   * POST /api/v1/company/orders/:orderId/cancel
   * Cancel an order — only while status is 'received'.
   */
  @Post(ORDERS_ROUTES.COMPANY_CANCEL)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel an order (company)',
    description:
      "Company-initiated cancellation. Only orders in 'received' status can be cancelled. " +
      'Once the order has been accepted by dispatch, contact support to cancel.',
  })
  @ApiParam({ name: 'orderId', description: 'Order ID or Reference Code', example: 'ORD-9K2M4X' })
  async cancelOrder(
    @Req() req: Request,
    @Param('orderId') orderId: string,
    @Body() dto: CancelCompanyOrderDto,
  ) {
    const user = req.user as { id: number; company_id?: number };
    const data = await this.ordersService.cancelCompanyOrder(user, orderId, dto);
    return ResponseUtil.success(data, 'Order cancelled successfully');
  }
}
