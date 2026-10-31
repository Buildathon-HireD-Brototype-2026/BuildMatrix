import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common';
import { OrdersRepository, OrderListResult, AdminOrderFilters } from '../repository/orders.repository';
import { TripsRepository } from '../../trips/repository/trips.repository';
import { CompaniesRepository } from '../../companies/repository/companies.repository';
import { MailService } from '../../../shared/mail/mail.service';
import { Order } from '../model/orders.model';
import { Trip } from '../../trips/model/trips.model';
import {
  CreateOrderDto,
  AcceptOrderDto,
  RejectOrderDto,
  CreateCompanyOrderDto,
  UpdateCompanyOrderDto,
  CancelCompanyOrderDto,
  ListCompanyOrdersQueryDto,
} from '../validation/orders.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { pool } from '../../../shared/database/pool';
import { OtpUtil } from '../../../shared/utils/otp.util';
import { AuditService } from '../../../shared/audit/audit.service';

/** Statuses a company is permitted to edit before dispatch picks it up */
const EDITABLE_STATUSES: string[] = ['received'];

/** Statuses a company is permitted to cancel */
const CANCELLABLE_STATUSES: string[] = ['received'];

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly tripsRepository: TripsRepository,
    private readonly companiesRepository: CompaniesRepository,
    @Optional() private readonly mailService?: MailService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // ADMIN METHODS (existing — unchanged)
  // ─────────────────────────────────────────────────────────────

  async getAllOrders(filters?: AdminOrderFilters): Promise<Order[]> {
    return this.ordersRepository.findAll(filters);
  }

  async getOrderById(id: number | string): Promise<Order> {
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

    if (company.status === 'suspended' || (company.status as string) === 'blocked') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Orders cannot be created for a blocked or suspended company. Current account status: '${company.status}'.`,
      });
    }

    // Require either scheduled_at OR (requested_date + requested_time)
    if (!dto.scheduled_at && (!dto.requested_date || !dto.requested_time)) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message:
          'Provide either scheduled_at (ISO8601 datetime) or both requested_date (YYYY-MM-DD) and requested_time (HH:MM).',
      });
    }

    const { requested_date, requested_time, scheduled_at } = this.parseDatetime(dto);

    // Validate future pickup time if scheduled_at is provided
    if (scheduled_at) {
      const scheduledTime = new Date(scheduled_at).getTime();
      if (!isNaN(scheduledTime) && scheduledTime <= Date.now()) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: 'Pickup date and time must be in the future.',
        });
      }
    }

    const order = await this.ordersRepository.create({
      company_id: dto.company_id,
      pickup_location: dto.pickup_location,
      drop_location: dto.drop_location,
      requested_date: requested_date!,
      requested_time: requested_time!,
      scheduled_at,
      vehicle_type: dto.vehicle_type,
      passenger_count: dto.passenger_count || 1,
      estimated_amount: dto.estimated_amount,
      estimated_duration_minutes: dto.estimated_duration_minutes,
      estimated_distance_km: dto.estimated_distance_km,
      contact_person: dto.contact_person,
      contact_phone: dto.contact_phone,
      receiver_phone: dto.receiver_phone,
      notes: dto.notes,
      source: dto.source || 'admin',
    });

    this.logger.log(
      `[Admin] Manual Order #${order.id} (${order.order_number}) created for Company ${dto.company_id} — ${order.pickup_location} → ${order.drop_location}`,
    );

    return order;
  }

  async acceptOrder(id: number | string, dto: AcceptOrderDto): Promise<{ order: Order; trip: Trip }> {
    const order = await this.getOrderById(id);
    if (order.status !== 'received') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    if ((dto.pickup_location || dto.drop_location) && order.source !== 'admin') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Pickup and drop-off locations can only be modified for orders created by Admin.',
      });
    }

    const finalPickupLocation = dto.pickup_location || order.pickup_location;
    const finalDropLocation = dto.drop_location || order.drop_location;
    const finalDistanceKm = dto.estimated_distance_km !== undefined ? dto.estimated_distance_km : order.estimated_distance_km;
    const finalDurationMinutes = dto.estimated_duration_minutes !== undefined ? dto.estimated_duration_minutes : order.estimated_duration_minutes;

    const updatedOrder = await this.ordersRepository.updateStatus(
      order.id,
      'accepted',
      undefined,
      undefined,
      {
        pickup_location: dto.pickup_location,
        drop_location: dto.drop_location,
        estimated_distance_km: dto.estimated_distance_km,
        estimated_duration_minutes: dto.estimated_duration_minutes,
      },
    );

    const initialTripStatus = dto.driver_id ? 'assigned' : 'unassigned';
    const trip = await this.tripsRepository.create({
      order_id: order.id,
      driver_id: dto.driver_id || null,
      trip_amount: Number(dto.trip_amount ?? order.estimated_amount ?? 0),
      notes: dto.notes || `Generated from Order #${order.order_number || order.id}`,
      estimated_duration_minutes: finalDurationMinutes,
      estimated_distance_km: finalDistanceKm,
      status: initialTripStatus,
    });

    this.logger.log(
      `[Order -> Trip] Order ${order.order_number || order.id} accepted → Trip ${trip.trip_number || trip.id} (${initialTripStatus})`,
    );

    // Send email notification to the company (non-blocking)
    try {
      const company = await this.companiesRepository.findById(order.company_id);
      const recipientEmail = company?.email || (order as any).company_email;
      if (this.mailService && recipientEmail) {
        await this.mailService.sendOrderAcceptanceEmail(recipientEmail, {
          orderId: order.id,
          tripId: trip.id,
          companyName: company?.name || (order as any).company_name || 'Valued Partner',
          contactName: order.contact_person || company?.contact_name,
          pickupLocation: finalPickupLocation,
          dropLocation: finalDropLocation,
          requestedDate: order.requested_date,
          requestedTime: order.requested_time,
          vehicleType: order.vehicle_type,
          tripAmount: Number(trip.trip_amount) || 0,
        });
      }
    } catch (emailErr: any) {
      this.logger.error(
        `[OrdersService] Failed to send order acceptance email for Order #${order.order_number || order.id}: ${emailErr?.message}`,
      );
    }

    return { order: updatedOrder!, trip };
  }

  async rejectOrder(id: number | string, dto: RejectOrderDto, adminUserId?: number): Promise<Order> {
    const order = await this.getOrderById(id);
    if (order.status !== 'received') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    const rejectedBy = dto.rejected_by || adminUserId;
    const updated = await this.ordersRepository.updateStatus(
      order.id,
      'rejected',
      dto.rejection_reason,
      rejectedBy,
    );

    if (this.auditService) {
      await this.auditService.log({
        userId: rejectedBy ? Number(rejectedBy) : null,
        action: 'ORDER_REJECTED',
        entityType: 'order',
        entityId: Number(order.id),
        previousValue: { status: order.status },
        newValue: { status: 'rejected', rejection_reason: dto.rejection_reason },
        metadata: {
          company_id: order.company_id,
          pickup_location: order.pickup_location,
          drop_location: order.drop_location,
          rejection_reason: dto.rejection_reason,
        },
      });
    }

    // Send email notification to the company (non-blocking)
    try {
      const company = await this.companiesRepository.findById(order.company_id);
      const recipientEmail = company?.email || (order as any).company_email;
      if (this.mailService && recipientEmail) {
        await this.mailService.sendOrderRejectionEmail(recipientEmail, {
          orderId: order.id,
          companyName: company?.name || (order as any).company_name || 'Valued Partner',
          contactName: order.contact_person || company?.contact_name,
          pickupLocation: order.pickup_location,
          dropLocation: order.drop_location,
          requestedDate: order.requested_date,
          requestedTime: order.requested_time,
          vehicleType: order.vehicle_type,
          rejectionReason: dto.rejection_reason,
        });
      }
    } catch (emailErr: any) {
      this.logger.error(
        `[OrdersService] Failed to send order rejection email for Order #${id}: ${emailErr?.message}`,
      );
    }

    return updated!;
  }

  // ─────────────────────────────────────────────────────────────
  // COMPANY-FACING METHODS (BE-201)
  // ─────────────────────────────────────────────────────────────

  /**
   * Resolve company_id from JWT payload.
   * Company users have company_id embedded in their JWT; throws if missing.
   */
  private resolveCompanyId(jwtPayload: { id: number; company_id?: number }): number {
    const companyId = jwtPayload.company_id;
    if (!companyId || isNaN(Number(companyId))) {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'This endpoint is only accessible to authenticated company users.',
      });
    }
    return Number(companyId);
  }

  /**
   * Verify the company exists and is verified/active.
   */
  private async assertCompanyVerified(companyId: number): Promise<void> {
    const company = await this.companiesRepository.findById(companyId);
    if (!company) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    if (company.status !== 'verified' && company.status !== 'active') {
      throw new BadRequestException({
        code: ERROR_CODES.COMPANY_NOT_VERIFIED,
        message: `${MESSAGES.ORDERS.COMPANY_NOT_VERIFIED} Current status: '${company.status}'.`,
      });
    }
  }

  /**
   * Parse date+time from either `scheduled_at` (ISO8601) or separate
   * `requested_date` + `requested_time` fields.
   * Returns { requested_date, requested_time, scheduled_at }.
   */
  private parseDatetime(dto: CreateOrderDto | CreateCompanyOrderDto | UpdateCompanyOrderDto): {
    requested_date?: string;
    requested_time?: string;
    scheduled_at?: string | null;
  } {
    if (dto.requested_date && dto.requested_time) {
      return {
        requested_date: dto.requested_date,
        requested_time: dto.requested_time,
        scheduled_at: dto.scheduled_at || null,
      };
    }

    if (dto.scheduled_at) {
      const d = new Date(dto.scheduled_at);
      if (isNaN(d.getTime())) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: 'scheduled_at is not a valid date-time.',
        });
      }
      const requested_date = d.toISOString().slice(0, 10);            // YYYY-MM-DD
      const requested_time = d.toISOString().slice(11, 19);           // HH:MM:SS
      return { requested_date, requested_time, scheduled_at: dto.scheduled_at };
    }

    return {
      requested_date: dto.requested_date,
      requested_time: dto.requested_time,
      scheduled_at: null,
    };
  }

  /**
   * POST /api/v1/company/orders
   * Create a new order for the authenticated company.
   */
  async createCompanyOrder(
    jwtUser: { id: number; company_id?: number },
    dto: CreateCompanyOrderDto,
  ): Promise<Order> {
    const companyId = this.resolveCompanyId(jwtUser);
    await this.assertCompanyVerified(companyId);

    // Require either scheduled_at OR (requested_date + requested_time)
    if (!dto.scheduled_at && (!dto.requested_date || !dto.requested_time)) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message:
          'Provide either scheduled_at (ISO8601 datetime) or both requested_date (YYYY-MM-DD) and requested_time (HH:MM).',
      });
    }

    const { requested_date, requested_time, scheduled_at } = this.parseDatetime(dto);

    const order = await this.ordersRepository.create({
      company_id: companyId,
      pickup_location: dto.pickup_location,
      drop_location: dto.drop_location,
      requested_date: requested_date!,
      requested_time: requested_time!,
      scheduled_at,
      vehicle_type: dto.vehicle_type,
      passenger_count: dto.passenger_count,
      contact_person: dto.contact_person,
      contact_phone: dto.contact_phone,
      receiver_phone: dto.receiver_phone,
      notes: dto.notes,
      estimated_distance_km: dto.estimated_distance_km,
      estimated_duration_minutes: dto.estimated_duration_minutes,
      source: 'portal',
    });

    this.logger.log(
      `[BE-201] Company ${companyId} created Order #${order.id} — ${order.pickup_location} → ${order.drop_location}`,
    );

    return order;
  }

  /**
   * GET /api/v1/company/orders
   * List all orders belonging to the authenticated company, with filters + pagination.
   */
  async listCompanyOrders(
    jwtUser: { id: number; company_id?: number },
    query: ListCompanyOrdersQueryDto,
  ): Promise<OrderListResult> {
    const companyId = this.resolveCompanyId(jwtUser);
    return this.ordersRepository.findByCompanyIdPaginated(companyId, {
      status: query.status,
      from_date: query.from_date,
      to_date: query.to_date,
      page: query.page,
      limit: query.limit,
    });
  }

  /**
   * GET /api/v1/company/orders/:orderId
   * Get a single order — verifies it belongs to the requesting company.
   */
  async getCompanyOrderById(
    jwtUser: { id: number; company_id?: number },
    orderId: number | string,
  ): Promise<Order> {
    const companyId = this.resolveCompanyId(jwtUser);
    const order = await this.ordersRepository.findByIdAndCompanyId(orderId, companyId);
    if (!order) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.ORDERS.NOT_FOUND,
      });
    }

    if (
      order.trip_id &&
      !order.closing_otp &&
      order.trip_status !== 'closed' &&
      order.trip_status !== 'completed' &&
      order.trip_status !== 'cancelled'
    ) {
      const code = OtpUtil.generateNumericOtp(6);
      try {
        await pool.query('UPDATE trips SET closing_otp = $1 WHERE id = $2', [code, order.trip_id]);
        await pool.query(
          `INSERT INTO otps (trip_id, otp_code, purpose, status, attempts, expires_at)
           VALUES ($1, $2, 'trip_close', 'pending', 0, NOW() + INTERVAL '7 days')
           ON CONFLICT DO NOTHING`,
          [order.trip_id, code],
        );
        order.closing_otp = code;
      } catch (err: any) {
        this.logger.warn(`Failed to persist closing_otp for order ${order.id} trip ${order.trip_id}: ${err.message}`);
      }
    }

    return order;
  }

  /**
   * PATCH /api/v1/company/orders/:orderId
   * Update editable fields — only when order status is 'received'.
   */
  async updateCompanyOrder(
    jwtUser: { id: number; company_id?: number },
    orderId: number | string,
    dto: UpdateCompanyOrderDto,
  ): Promise<Order> {
    const companyId = this.resolveCompanyId(jwtUser);

    // Confirm order exists and belongs to this company
    const existing = await this.ordersRepository.findByIdAndCompanyId(orderId, companyId);
    if (!existing) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.ORDERS.NOT_FOUND,
      });
    }

    // Guard: only editable in 'received' state
    if (!EDITABLE_STATUSES.includes(existing.status)) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Order cannot be edited once it has been ${existing.status}. Only orders in 'received' status can be modified.`,
      });
    }

    const { requested_date, requested_time, scheduled_at } = this.parseDatetime(dto);

    const updated = await this.ordersRepository.updateOrderFields(existing.id, companyId, {
      pickup_location: dto.pickup_location,
      drop_location: dto.drop_location,
      requested_date,
      requested_time,
      scheduled_at,
      vehicle_type: dto.vehicle_type,
      passenger_count: dto.passenger_count,
      contact_person: dto.contact_person,
      contact_phone: dto.contact_phone,
      receiver_phone: dto.receiver_phone,
      notes: dto.notes,
      estimated_distance_km: dto.estimated_distance_km,
      estimated_duration_minutes: dto.estimated_duration_minutes,
    });

    if (!updated) {
      // updateOrderFields returns null if the WHERE clause (status = 'received') didn't match
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    this.logger.log(`[BE-201] Company ${companyId} updated Order #${existing.order_number || existing.id}`);
    return updated;
  }

  /**
   * POST /api/v1/company/orders/:orderId/cancel
   * Cancel an order — only allowed when status is 'received'.
   */
  async cancelCompanyOrder(
    jwtUser: { id: number; company_id?: number },
    orderId: number | string,
    dto: CancelCompanyOrderDto,
  ): Promise<Order> {
    const companyId = this.resolveCompanyId(jwtUser);

    const existing = await this.ordersRepository.findByIdAndCompanyId(orderId, companyId);
    if (!existing) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.ORDERS.NOT_FOUND,
      });
    }

    if (!CANCELLABLE_STATUSES.includes(existing.status)) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Order cannot be cancelled. Current status is '${existing.status}'. Only orders in 'received' status can be cancelled by the company.`,
      });
    }

    const cancelled = await this.ordersRepository.cancelOrder(
      existing.id,
      companyId,
      jwtUser.id,
      dto.cancellation_reason,
    );

    if (!cancelled) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
      });
    }

    this.logger.log(
      `[BE-201] Company ${companyId} (user ${jwtUser.id}) cancelled Order #${existing.order_number || existing.id}`,
    );
    return cancelled;
  }
}
