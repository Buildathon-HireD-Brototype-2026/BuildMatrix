import { NotFoundException, BadRequestException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersRepository } from '../repository/orders.repository';
import { TripsRepository } from '../../trips/repository/trips.repository';
import { CompaniesRepository } from '../../companies/repository/companies.repository';
import { MailService } from '../../../shared/mail/mail.service';
import { Order } from '../model/orders.model';
import { Trip } from '../../trips/model/trips.model';

describe('OrdersService (Order -> Trip Lifecycle & Enhancements)', () => {
  let service: OrdersService;
  let mockOrdersRepo: Partial<OrdersRepository>;
  let mockTripsRepo: Partial<TripsRepository>;
  let mockCompaniesRepo: Partial<CompaniesRepository>;
  let mockMailService: Partial<MailService>;

  const mockOrder: Order = {
    id: 1,
    company_id: 10,
    pickup_location: 'Willingdon Island Wharf',
    drop_location: 'Edappally Toll',
    requested_date: '2026-10-08',
    requested_time: '14:30',
    vehicle_type: 'Heavy Truck',
    estimated_amount: 3500,
    estimated_duration_minutes: 45,
    estimated_distance_km: 22.5,
    contact_person: 'Rahul Varma',
    contact_phone: '+91 9847012345',
    status: 'received',
    source: 'portal',
    created_at: new Date(),
    updated_at: new Date(),
  };

  const mockTrip: Trip = {
    id: 101,
    order_id: 1,
    driver_id: null,
    trip_amount: 3500,
    status: 'unassigned',
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    mockOrdersRepo = {
      findAll: jest.fn().mockResolvedValue([mockOrder]),
      findById: jest.fn().mockImplementation((id: number) => {
        return Promise.resolve(id === 1 ? { ...mockOrder } : null);
      }),
      findByCompanyId: jest.fn().mockResolvedValue([mockOrder]),
      create: jest.fn().mockImplementation((data) => {
        return Promise.resolve({ ...mockOrder, ...data, id: 2 });
      }),
      updateStatus: jest.fn().mockImplementation((id, status, reason, rejectedBy, overrides) => {
        return Promise.resolve({
          ...mockOrder,
          status,
          rejection_reason: reason,
          rejected_by: rejectedBy,
          ...(overrides || {}),
        });
      }),
    };

    mockTripsRepo = {
      create: jest.fn().mockImplementation((data) => {
        return Promise.resolve({ ...mockTrip, ...data });
      }),
    };

    mockCompaniesRepo = {
      findById: jest.fn().mockImplementation((id: number) => {
        if (id === 10)
          return Promise.resolve({
            id: 10,
            name: 'Apex Logistics',
            email: 'partner@apexlogistics.com',
            status: 'verified',
          } as any);
        if (id === 20) return Promise.resolve({ id: 20, name: 'Onboarding Co', status: 'onboarding' } as any);
        if (id === 30) return Promise.resolve({ id: 30, name: 'Review Co', status: 'under_review' } as any);
        if (id === 40) return Promise.resolve({ id: 40, name: 'Active Co', status: 'active' } as any);
        if (id === 50) return Promise.resolve({ id: 50, name: 'Suspended Co', status: 'suspended' } as any);
        return Promise.resolve(null);
      }),
    };

    mockMailService = {
      sendOrderRejectionEmail: jest.fn().mockResolvedValue(true),
      sendOrderAcceptanceEmail: jest.fn().mockResolvedValue(true),
    };

    service = new OrdersService(
      mockOrdersRepo as OrdersRepository,
      mockTripsRepo as TripsRepository,
      mockCompaniesRepo as CompaniesRepository,
      mockMailService as MailService,
    );
  });

  describe('getAllOrders and getOrderById', () => {
    it('should retrieve all orders', async () => {
      const result = await service.getAllOrders();
      expect(result).toHaveLength(1);
      expect(result[0].contact_person).toBe('Rahul Varma');
    });

    it('should retrieve order by id', async () => {
      const result = await service.getOrderById(1);
      expect(result.id).toBe(1);
    });

    it('should throw NotFoundException if order does not exist', async () => {
      await expect(service.getOrderById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('acceptOrder (Order becomes a Trip flow)', () => {
    it('should transition order to accepted and create an unassigned trip when no driver specified', async () => {
      const result = await service.acceptOrder(1, {});
      expect(result.order.status).toBe('accepted');
      expect(result.trip.order_id).toBe(1);
      expect(result.trip.status).toBe('unassigned');
      expect(mockTripsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          order_id: 1,
          driver_id: null,
          status: 'unassigned',
          trip_amount: 3500,
        }),
      );
      expect(mockMailService.sendOrderAcceptanceEmail).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        expect.objectContaining({
          orderId: 1,
          tripId: 101,
          companyName: 'Apex Logistics',
        }),
      );
    });

    it('should transition order to accepted and create an assigned trip when driver is provided', async () => {
      const result = await service.acceptOrder(1, { driver_id: 5 });
      expect(result.order.status).toBe('accepted');
      expect(result.trip.driver_id).toBe(5);
      expect(result.trip.status).toBe('assigned');
      expect(mockTripsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          order_id: 1,
          driver_id: 5,
          status: 'assigned',
        }),
      );
    });

    it('should persist overridden pickup, drop, distance, and duration on order and trip', async () => {
      jest.spyOn(service, 'getOrderById').mockResolvedValueOnce({
        ...mockOrder,
        source: 'admin',
      });
      const result = await service.acceptOrder(1, {
        pickup_location: 'New Pickup Hub, Kochi',
        drop_location: 'New Drop Depot, Aluva',
        estimated_distance_km: 35.5,
        estimated_duration_minutes: 60,
      });

      expect(mockOrdersRepo.updateStatus).toHaveBeenCalledWith(
        1,
        'accepted',
        undefined,
        undefined,
        {
          pickup_location: 'New Pickup Hub, Kochi',
          drop_location: 'New Drop Depot, Aluva',
          estimated_distance_km: 35.5,
          estimated_duration_minutes: 60,
        },
      );
      expect(mockTripsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          order_id: 1,
          estimated_distance_km: 35.5,
          estimated_duration_minutes: 60,
        }),
      );
      expect(mockMailService.sendOrderAcceptanceEmail).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        expect.objectContaining({
          pickupLocation: 'New Pickup Hub, Kochi',
          dropLocation: 'New Drop Depot, Aluva',
        }),
      );
    });

    it('should throw BadRequestException if attempting to override pickup or drop locations for non-admin order', async () => {
      jest.spyOn(service, 'getOrderById').mockResolvedValueOnce({
        ...mockOrder,
        source: 'portal',
      });
      await expect(
        service.acceptOrder(1, {
          pickup_location: 'Different Hub',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if order is not in received status', async () => {
      jest.spyOn(service, 'getOrderById').mockResolvedValueOnce({
        ...mockOrder,
        status: 'accepted',
      });
      await expect(service.acceptOrder(1, {})).rejects.toThrow(BadRequestException);
    });
  });

  describe('rejectOrder (Audit attribution & Email notification)', () => {
    it('should reject order, store rejection reason and rejected_by user id, and send email notification', async () => {
      const result = await service.rejectOrder(
        1,
        { rejection_reason: 'No heavy vehicles available for scheduled slot' },
        42,
      );
      expect(result.status).toBe('rejected');
      expect(mockOrdersRepo.updateStatus).toHaveBeenCalledWith(
        1,
        'rejected',
        'No heavy vehicles available for scheduled slot',
        42,
      );
      expect(mockMailService.sendOrderRejectionEmail).toHaveBeenCalledWith(
        'partner@apexlogistics.com',
        expect.objectContaining({
          orderId: 1,
          companyName: 'Apex Logistics',
          rejectionReason: 'No heavy vehicles available for scheduled slot',
        }),
      );
    });
  });

  describe('createOrder (Company Status Enforcement)', () => {
    it('should create order when company status is verified', async () => {
      const result = await service.createOrder({
        company_id: 10,
        pickup_location: 'Location A',
        drop_location: 'Location B',
        requested_date: '2026-10-15',
        requested_time: '10:00',
      });
      expect(result).toBeDefined();
      expect(mockOrdersRepo.create).toHaveBeenCalled();
    });

    it('should create order when company status is active', async () => {
      const result = await service.createOrder({
        company_id: 40,
        pickup_location: 'Location A',
        drop_location: 'Location B',
        requested_date: '2026-10-15',
        requested_time: '10:00',
      });
      expect(result).toBeDefined();
      expect(mockOrdersRepo.create).toHaveBeenCalled();
    });

    it('should allow admin to create order when company is in onboarding status', async () => {
      const result = await service.createOrder({
        company_id: 20,
        pickup_location: 'Location A',
        drop_location: 'Location B',
        requested_date: '2026-10-15',
        requested_time: '10:00',
      });
      expect(result).toBeDefined();
      expect(mockOrdersRepo.create).toHaveBeenCalled();
    });

    it('should allow admin to create order when company is in under_review status', async () => {
      const result = await service.createOrder({
        company_id: 30,
        pickup_location: 'Location A',
        drop_location: 'Location B',
        requested_date: '2026-10-15',
        requested_time: '10:00',
      });
      expect(result).toBeDefined();
      expect(mockOrdersRepo.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException if company is suspended or blocked', async () => {
      await expect(
        service.createOrder({
          company_id: 50,
          pickup_location: 'Location A',
          drop_location: 'Location B',
          requested_date: '2026-10-15',
          requested_time: '10:00',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if company does not exist', async () => {
      await expect(
        service.createOrder({
          company_id: 999,
          pickup_location: 'Location A',
          drop_location: 'Location B',
          requested_date: '2026-10-15',
          requested_time: '10:00',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should create manual order with scheduled_at, passenger_count and receiver_phone', async () => {
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      const result = await service.createOrder({
        company_id: 10,
        pickup_location: 'MG Road, Kochi',
        drop_location: 'Infopark, Kakkanad',
        scheduled_at: futureDate,
        passenger_count: 3,
        vehicle_type: 'suv',
        contact_person: 'Anil Kumar',
        contact_phone: '+91 9876543210',
        receiver_phone: '+91 9876543211',
        notes: 'VIP client from WhatsApp booking',
      });
      expect(result).toBeDefined();
      expect(mockOrdersRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          company_id: 10,
          pickup_location: 'MG Road, Kochi',
          drop_location: 'Infopark, Kakkanad',
          passenger_count: 3,
          vehicle_type: 'suv',
          contact_person: 'Anil Kumar',
          contact_phone: '+91 9876543210',
          receiver_phone: '+91 9876543211',
          notes: 'VIP client from WhatsApp booking',
          source: 'admin',
        }),
      );
    });

    it('should default source to admin for manual admin order creation (PRD 1.4 & 5.2)', async () => {
      await service.createOrder({
        company_id: 10,
        pickup_location: 'Location A',
        drop_location: 'Location B',
        requested_date: '2026-10-15',
        requested_time: '10:00',
      });
      expect(mockOrdersRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          company_id: 10,
          source: 'admin',
        }),
      );
    });

    it('should enforce source portal when company creates an order via createCompanyOrder', async () => {
      const order = await service.createCompanyOrder(
        { id: 99, company_id: 10 },
        {
          pickup_location: 'Company HQ, Kochi',
          drop_location: 'Port Terminal, Kochi',
          requested_date: '2026-10-15',
          requested_time: '14:00',
        },
      );
      expect(order).toBeDefined();
      expect(mockOrdersRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          company_id: 10,
          source: 'portal',
        }),
      );
    });

    it('should throw BadRequestException if scheduled_at is in the past', async () => {
      const pastDate = new Date(Date.now() - 86400000).toISOString();
      await expect(
        service.createOrder({
          company_id: 10,
          pickup_location: 'MG Road',
          drop_location: 'Airport',
          scheduled_at: pastDate,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if neither scheduled_at nor date/time provided', async () => {
      await expect(
        service.createOrder({
          company_id: 10,
          pickup_location: 'MG Road',
          drop_location: 'Airport',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
