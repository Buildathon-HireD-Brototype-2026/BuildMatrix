import { Controller, Get, Post, Param, Body, UseGuards, ParseIntPipe, Req } from '@nestjs/common';
import { OrdersService } from '../service/orders.service';
import { CreateOrderDto, AcceptOrderDto, RejectOrderDto } from '../validation/orders.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { ORDERS_ROUTES } from '../routes/orders.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([ORDERS_ROUTES.ROOT, ORDERS_ROUTES.ADMIN_ROOT])
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async getAllOrders() {
    const data = await this.ordersService.getAllOrders();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(ORDERS_ROUTES.BY_ID)
  async getOrderById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.ordersService.getOrderById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Post()
  async createOrder(@Body() dto: CreateOrderDto) {
    const data = await this.ordersService.createOrder(dto);
    return {
      message: MESSAGES.ORDERS.CREATED,
      data,
    };
  }

  @Post(ORDERS_ROUTES.ACCEPT)
  async acceptOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AcceptOrderDto,
  ) {
    const data = await this.ordersService.acceptOrder(id, dto);
    return {
      message: MESSAGES.ORDERS.ACCEPTED,
      data,
    };
  }

  @Post(ORDERS_ROUTES.REJECT)
  async rejectOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectOrderDto,
    @Req() req: any,
  ) {
    const rejectedBy = dto.rejected_by ?? req?.user?.id ?? null;
    const data = await this.ordersService.rejectOrder(id, {
      ...dto,
      rejected_by: rejectedBy,
    });
    return {
      message: MESSAGES.ORDERS.REJECTED,
      data,
    };
  }
}
