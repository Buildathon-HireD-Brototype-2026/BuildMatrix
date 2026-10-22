import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { OrdersRepository } from '../repository/orders.repository';
import { TripsRepository } from '../../trips/repository/trips.repository';
import { CompaniesRepository } from '../../companies/repository/companies.repository';
import { Order } from '../model/orders.model';
import { Trip } from '../../trips/model/trips.model';
import { CreateOrderDto, AcceptOrderDto, RejectOrderDto } from '../validation/orders.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly tripsRepository: TripsRepository,
    private readonly companiesRepository: CompaniesRepository,
  ) {}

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
    const company = await this.companiesRepository.findById(dto.company_id);
    if (!company) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }

    if (company.status !== 'verified' && company.status !== 'active') {
      throw new BadRequestException({
        code: ERROR_CODES.COMPANY_NOT_VERIFIED,
        message: `Company must be verified before creating orders. Current account status: '${company.status}'. Please upload compliance documents and wait for verification.`,
      });
    }

    return this.ordersRepository.create(dto);
  }

  async acceptOrder(id: number, dto: AcceptOrderDto): Promise<{ order: Order; trip: Trip }> {
    const order = await this.getOrderById(id);
    if (order.status !== 'received') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    const updatedOrder = await this.ordersRepository.updateStatus(id, 'accepted');

    // Order becomes a trip! Status is 'assigned' if driver provided, or 'unassigned' if driver to be assigned later
    const initialTripStatus = dto.driver_id ? 'assigned' : 'unassigned';
    const trip = await this.tripsRepository.create({
      order_id: id,
      driver_id: dto.driver_id || null,
      trip_amount: Number(dto.trip_amount ?? order.estimated_amount ?? 0),
      notes: dto.notes || `Generated from Order #${id}`,
      estimated_duration_minutes: order.estimated_duration_minutes,
      estimated_distance_km: order.estimated_distance_km,
      status: initialTripStatus,
    });

    this.logger.log(
      `[Order -> Trip] Order ${id} accepted and transitioned to Trip ${trip.id} (${initialTripStatus})`,
    );

    return { order: updatedOrder!, trip };
  }

  async rejectOrder(id: number, dto: RejectOrderDto, adminUserId?: number): Promise<Order> {
    const order = await this.getOrderById(id);
    if (order.status !== 'received') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    const rejectedBy = dto.rejected_by || adminUserId;
    const updated = await this.ordersRepository.updateStatus(
      id,
      'rejected',
      dto.rejection_reason,
      rejectedBy,
    );
    return updated!;
  }
}
