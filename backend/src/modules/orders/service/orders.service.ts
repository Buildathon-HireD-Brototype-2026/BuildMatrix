import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { OrdersRepository } from '../repository/orders.repository';
import { Order } from '../model/orders.model';
import { CreateOrderDto, AcceptOrderDto, RejectOrderDto } from '../validation/orders.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class OrdersService {
  constructor(private readonly ordersRepository: OrdersRepository) {}

  async getAllOrders(): Promise<Order[]> {
    return this.ordersRepository.findAll();
  }

  async getOrderById(id: number): Promise<Order> {
    const order = await this.ordersRepository.findById(id);
    if (!order) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.ORDERS.NOT_FOUND,
      });
    }
    return order;
  }

  async getCompanyOrders(companyId: number): Promise<Order[]> {
    return this.ordersRepository.findByCompanyId(companyId);
  }

  async createOrder(dto: CreateOrderDto): Promise<Order> {
    return this.ordersRepository.create(dto);
  }

  async rejectOrder(id: number, dto: RejectOrderDto): Promise<Order> {
    const order = await this.getOrderById(id);
    if (order.status !== 'received') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    const updated = await this.ordersRepository.updateStatus(id, 'rejected', dto.rejection_reason);
    return updated;
  }
}
