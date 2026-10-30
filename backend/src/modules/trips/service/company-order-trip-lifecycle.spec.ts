import { BadRequestException } from '@nestjs/common';
import { CompaniesService } from '../../companies/service/companies.service';
import { CompaniesRepository } from '../../companies/repository/companies.repository';
import { OrdersService } from '../../orders/service/orders.service';
import { OrdersRepository } from '../../orders/repository/orders.repository';
import { TripsService } from './trips.service';
import { TripsRepository } from '../repository/trips.repository';
import { PayrollRepository } from '../../payroll/repository/payroll.repository';
import { WalletService } from '../../wallet/service/wallet.service';
import { OtpsService } from '../../otps/service/otps.service';
import { StorageService } from '../../../shared/storage/storage.service';
import { Company } from '../../companies/model/companies.model';
import { Order } from '../../orders/model/orders.model';
import { Trip } from '../model/trips.model';
import { pool } from '../../../shared/database/pool';

describe('End-to-End Workflow: Company Create/Edit -> Order Create/Edit/Reject/Accept -> Trip Transit & Closure with Platform Share', () => {
  let companiesService: CompaniesService;
  let ordersService: OrdersService;
  let tripsService: TripsService;

  let mockCompaniesRepo: Partial<CompaniesRepository>;
  let mockOrdersRepo: Partial<OrdersRepository>;
  let mockTripsRepo: Partial<TripsRepository>;
  let mockPayrollRepo: Partial<PayrollRepository>;
  let mockWalletService: Partial<WalletService>;
  let mockOtpsService: Partial<OtpsService>;
  let mockStorageService: Partial<StorageService>;

  // In-memory state tracking for lifecycle test
  let companiesStore: Record<number, Company> = {};
  let ordersStore: Record<number, Order> = {};
  let tripsStore: Record<number, Trip> = {};
  let payrollStore: any[] = [];
  let walletTransactions: any[] = [];

  beforeEach(() => {
    companiesStore = {};
    ordersStore = {};
    tripsStore = {};
    payrollStore = [];
    walletTransactions = [];

    let companyIdCounter = 1;
    let orderIdCounter = 1;
    let tripIdCounter = 101;

    // Mock CompaniesRepository
    mockCompaniesRepo = {
      create: jest.fn().mockImplementation(async (data: Partial<Company>) => {
        const id = companyIdCounter++;
        const pShare = data.platform_share_percent ?? data.company_share_percent ?? 70;
        const comp: Company = {
          id,
          name: data.name!,
          contact_name: data.contact_name,
          email: data.email,
          phone: data.phone,
          address: data.address,
          status: data.status || 'active',
          driver_share_percent: data.driver_share_percent ?? 30,
          platform_share_percent: pShare,
          company_share_percent: pShare,
          created_at: new Date(),
          updated_at: new Date(),
        };
        companiesStore[id] = comp;
        return comp;
      }),
      findById: jest.fn().mockImplementation(async (id: number) => {
        return companiesStore[id] || null;
      }),
      findByEmail: jest.fn().mockImplementation(async (email: string) => {
        return Object.values(companiesStore).find((c) => c.email === email) || null;
      }),
      updateCompany: jest.fn().mockImplementation(async (id: number, data: Partial<Company>) => {
        const existing = companiesStore[id];
        if (!existing) return null;
        const pShare = (data as any).platform_share_percent ?? data.company_share_percent ?? existing.platform_share_percent;
        const updated: Company = {
          ...existing,
          ...data,
          platform_share_percent: pShare,
          company_share_percent: pShare,
          updated_at: new Date(),
        };
        companiesStore[id] = updated;
        return updated;
      }),
      updateSplit: jest.fn().mockImplementation(async (id: number, driverShare: number, platformShare: number) => {
        const existing = companiesStore[id];
        if (!existing) return null;
        const updated: Company = {
          ...existing,
          driver_share_percent: driverShare,
          platform_share_percent: platformShare,
          company_share_percent: platformShare,
          updated_at: new Date(),
        };
        companiesStore[id] = updated;
        return updated;
      }),
    };

    // Mock OrdersRepository
    mockOrdersRepo = {
      create: jest.fn().mockImplementation(async (data: Partial<Order>) => {
        const id = orderIdCounter++;
        const order: Order = {
          id,
          order_number: `ORD-${id}`,
          company_id: data.company_id!,
          pickup_location: data.pickup_location!,
          drop_location: data.drop_location!,
          requested_date: data.requested_date || '2026-10-25',
          requested_time: data.requested_time || '10:00:00',
          vehicle_type: data.vehicle_type || 'sedan',
          passenger_count: data.passenger_count || 1,
          estimated_amount: data.estimated_amount || 10000,
          status: 'received',
          source: data.source || 'portal',
          notes: data.notes || '',
          created_at: new Date(),
          updated_at: new Date(),
        };
        ordersStore[id] = order;
        return order;
      }),
      findById: jest.fn().mockImplementation(async (id: number) => {
        return ordersStore[id] || null;
      }),
      findByIdAndCompanyId: jest.fn().mockImplementation(async (id: number | string, companyId: number) => {
        const order = ordersStore[Number(id)];
        if (!order || order.company_id !== companyId) return null;
        return order;
      }),
      updateStatus: jest.fn().mockImplementation(async (id: number, status: any, reason?: string) => {
        const existing = ordersStore[id];
        if (!existing) return null;
        existing.status = status;
        if (reason) existing.rejection_reason = reason;
        existing.updated_at = new Date();
        return existing;
      }),
      updateOrderFields: jest.fn().mockImplementation(async (id: number, companyId: number, fields: any) => {
        const existing = ordersStore[id];
        if (!existing || existing.company_id !== companyId || existing.status !== 'received') return null;
        Object.assign(existing, fields);
        existing.updated_at = new Date();
        return existing;
      }),
    };

    // Mock TripsRepository
    mockTripsRepo = {
      create: jest.fn().mockImplementation(async (data: Partial<Trip>) => {
        const id = tripIdCounter++;
        const comp = companiesStore[1];
        const pShare = comp ? (comp.platform_share_percent ?? 20) : 20;
        const dShare = comp ? comp.driver_share_percent : 80;
        const fare = Number(data.trip_amount) || 10000;
        const dAmount = Math.round((fare * dShare) / 100 * 100) / 100;
        const pAmount = Math.round((fare - dAmount) * 100) / 100;

        const trip: Trip = {
          id,
          trip_number: `TRP-${id}`,
          order_id: data.order_id!,
          driver_id: data.driver_id || null,
          trip_amount: fare,
          driver_share_percent: dShare,
          platform_share_percent: pShare,
          company_share_percent: pShare,
          driver_share_amount: dAmount,
          platform_share_amount: pAmount,
          company_share_amount: pAmount,
          status: data.status || (data.driver_id ? 'assigned' : 'unassigned'),
          company_id: data.order_id ? ordersStore[data.order_id]?.company_id : 1,
          created_at: new Date(),
          updated_at: new Date(),
        };
        tripsStore[id] = trip;
        return trip;
      }),
      findById: jest.fn().mockImplementation(async (id: number) => {
        return tripsStore[id] || null;
      }),
      assignDriver: jest.fn().mockImplementation(async (id: number, driverId: number) => {
        const trip = tripsStore[id];
        if (!trip) return null;
        trip.driver_id = driverId;
        trip.status = 'assigned';
        return trip;
      }),
      startTrip: jest.fn().mockImplementation(async (id: number, startSelfieUrl?: string) => {
        const trip = tripsStore[id];
        if (!trip) return null;
        trip.status = 'ongoing';
        trip.start_selfie_url = startSelfieUrl || null;
        trip.start_time = new Date();
        return trip;
      }),
      updateStartSelfie: jest.fn().mockImplementation(async (id: number, url: string) => {
        const trip = tripsStore[id];
        if (trip) trip.start_selfie_url = url;
        return trip;
      }),
      completeTrip: jest.fn().mockImplementation(async (id: number, closureUrl?: string, shares?: any) => {
        const trip = tripsStore[id];
        if (!trip) return null;
        trip.status = 'closed';
        trip.closure_selfie_url = closureUrl || null;
        trip.end_time = new Date();
        if (shares) {
          if (shares.driver_share_percent != null) trip.driver_share_percent = shares.driver_share_percent;
          const pPercent = shares.platform_share_percent ?? shares.company_share_percent;
          if (pPercent != null) {
            trip.platform_share_percent = pPercent;
            trip.company_share_percent = pPercent;
          }
          if (shares.driver_share_amount != null) trip.driver_share_amount = shares.driver_share_amount;
          const pAmount = shares.platform_share_amount ?? shares.company_share_amount;
          if (pAmount != null) {
            trip.platform_share_amount = pAmount;
            trip.company_share_amount = pAmount;
          }
        }
        return trip;
      }),
      addExpense: jest.fn().mockImplementation(async (expense: any) => {
        const trip = tripsStore[expense.trip_id];
        if (trip) {
          if (!trip.expenses) trip.expenses = [];
          trip.expenses.push(expense);
        }
      }),
      resolveDriverId: jest.fn().mockImplementation(async (id: number) => id),
    };

    mockPayrollRepo = {
      createRecord: jest.fn().mockImplementation(async (data) => {
        payrollStore.push(data);
        return { id: payrollStore.length, ...data };
      }),
    };

    mockWalletService = {
      creditWallet: jest.fn().mockImplementation(async (data) => {
        walletTransactions.push(data);
        return { id: walletTransactions.length, ...data };
      }),
    };

    mockOtpsService = {
      verifyOtp: jest.fn().mockResolvedValue({ id: 1, is_verified: true } as any),
    };

    mockStorageService = {};

    companiesService = new CompaniesService(
      mockCompaniesRepo as CompaniesRepository,
      mockStorageService as StorageService,
    );
    ordersService = new OrdersService(
      mockOrdersRepo as OrdersRepository,
      mockTripsRepo as TripsRepository,
      mockCompaniesRepo as CompaniesRepository,
    );
    const mockClient = {
      query: jest.fn().mockImplementation(async (text: string, params: any[] = []) => {
        if (text.includes('FOR UPDATE')) {
          const tripId = Number(params[0]);
          return { rows: tripsStore[tripId] ? [{ ...tripsStore[tripId] }] : [] };
        }
        return { rows: [] };
      }),
      release: jest.fn(),
    };
    (jest.spyOn(pool, 'connect') as any).mockImplementation(async () => mockClient);

    jest.spyOn(pool, 'query').mockImplementation(async (text: string, params: any[] = []) => {
      if (text.includes('FROM companies WHERE id = $1') || text.includes('companies WHERE id = $1')) {
        const comp = companiesStore[Number(params[0])];
        return { rows: comp ? [{ ...comp }] : [] } as any;
      }
      return { rows: [] } as any;
    });

        tripsService = new TripsService(
      mockTripsRepo as TripsRepository,
      mockOtpsService as OtpsService,
      mockWalletService as WalletService,
      undefined,
      mockPayrollRepo as PayrollRepository,
    );
  });

  // ─────────────────────────────────────────────────────────────
  // 1. Company Creation & Validation
  // ─────────────────────────────────────────────────────────────
  describe('Step 1: Company Creation', () => {
    it('creates a new company with valid Driver Share and Platform Share totaling 100%', async () => {
      const company = await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        contact_name: 'John Doe',
        email: 'partner@apexlogistics.com',
        phone: '+91 9876543210',
        driver_share_percent: 80,
        platform_share_percent: 20,
        status: 'active',
      });

      expect(company.id).toBe(1);
      expect(company.driver_share_percent).toBe(80);
      expect(company.platform_share_percent).toBe(20);
      expect(company.company_share_percent).toBe(20);
    });

    it('rejects company creation if Driver Share + Platform Share does not equal 100%', async () => {
      await expect(
        companiesService.createCompany({
          name: 'Invalid Split Corp',
          email: 'invalid@split.com',
          driver_share_percent: 80,
          platform_share_percent: 30, // Sum = 110
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Company Edit & Split Adjustment
  // ─────────────────────────────────────────────────────────────
  describe('Step 2: Company Edit', () => {
    it('updates company profile and revenue split to 75% Driver / 25% Platform', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 80,
        platform_share_percent: 20,
        status: 'active',
      });

      const updated = await companiesService.updateSplit(1, {
        driver_share_percent: 75,
        platform_share_percent: 25,
      });

      expect(updated.driver_share_percent).toBe(75);
      expect(updated.platform_share_percent).toBe(25);
      expect(updated.company_share_percent).toBe(25);
    });

    it('rejects split update if sum is not 100%', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 80,
        platform_share_percent: 20,
        status: 'active',
      });

      await expect(
        companiesService.updateSplit(1, {
          driver_share_percent: 75,
          platform_share_percent: 30, // Sum = 105
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 3. Order Creation
  // ─────────────────────────────────────────────────────────────
  describe('Step 3: Order Creation', () => {
    it('creates an order in received status for a verified active company', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 75,
        platform_share_percent: 25,
        status: 'active',
      });

      const order = await ordersService.createOrder({
        company_id: 1,
        pickup_location: 'Kochi Airport Terminal 2',
        drop_location: 'Infopark Phase 1, Kakkanad',
        requested_date: '2026-10-25',
        requested_time: '10:30',
        vehicle_type: 'sedan',
      });

      expect(order.id).toBe(1);
      expect(order.status).toBe('received');
      expect(order.pickup_location).toBe('Kochi Airport Terminal 2');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 4. Order Edit
  // ─────────────────────────────────────────────────────────────
  describe('Step 4: Order Edit', () => {
    it('allows editing an order while in received status', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 75,
        platform_share_percent: 25,
        status: 'active',
      });

      const order = await ordersService.createOrder({
        company_id: 1,
        pickup_location: 'Kochi Airport',
        drop_location: 'Infopark',
        requested_date: '2026-10-25',
        requested_time: '10:30',
      });

      const updated = await ordersService.updateCompanyOrder(
        { id: 2, company_id: 1 },
        order.id,
        {
          pickup_location: 'Kochi Airport Terminal 3 International',
          notes: 'Special VIP passenger instructions',
        },
      );

      expect(updated.pickup_location).toBe('Kochi Airport Terminal 3 International');
      expect(updated.notes).toBe('Special VIP passenger instructions');
    });

    it('rejects order edit if order is no longer in received status (e.g. accepted)', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 75,
        platform_share_percent: 25,
        status: 'active',
      });

      const order = await ordersService.createOrder({
        company_id: 1,
        pickup_location: 'Kochi Airport',
        drop_location: 'Infopark',
        requested_date: '2026-10-25',
        requested_time: '10:30',
      });

      // Accept order -> moves to 'accepted'
      await ordersService.acceptOrder(order.id, { driver_id: 7 });

      // Attempt to edit now
      await expect(
        ordersService.updateCompanyOrder(
          { id: 2, company_id: 1 },
          order.id,
          { pickup_location: 'Should not allow edit' },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 5. Order Reject Workflow
  // ─────────────────────────────────────────────────────────────
  describe('Step 5: Order Reject Workflow', () => {
    it('rejects an order with reason and updates status to rejected', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 75,
        platform_share_percent: 25,
        status: 'active',
      });

      const order = await ordersService.createOrder({
        company_id: 1,
        pickup_location: 'Kochi Airport',
        drop_location: 'Infopark',
        requested_date: '2026-10-25',
        requested_time: '10:30',
      });

      const rejected = await ordersService.rejectOrder(
        order.id,
        { rejection_reason: 'No vehicles available in pickup vicinity' },
        1,
      );

      expect(rejected.status).toBe('rejected');
      expect(rejected.rejection_reason).toBe('No vehicles available in pickup vicinity');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 6. Order Accept & Trip Creation
  // ─────────────────────────────────────────────────────────────
  describe('Step 6: Order Accept -> Trip Creation', () => {
    it('accepts an order, assigns a driver, and initializes trip with agreed fare and split', async () => {
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 75,
        platform_share_percent: 25,
        status: 'active',
      });

      const order = await ordersService.createOrder({
        company_id: 1,
        pickup_location: 'Kochi Airport',
        drop_location: 'Infopark',
        requested_date: '2026-10-25',
        requested_time: '10:30',
      });

      const result = await ordersService.acceptOrder(order.id, {
        driver_id: 7,
        trip_amount: 10000,
      });

      expect(result.order.status).toBe('accepted');
      expect(result.trip.id).toBe(101);
      expect(result.trip.driver_id).toBe(7);
      expect(result.trip.status).toBe('assigned');
      expect(result.trip.driver_share_percent).toBe(75);
      expect(result.trip.platform_share_percent).toBe(25);
      expect(result.trip.driver_share_amount).toBe(7500);
      expect(result.trip.platform_share_amount).toBe(2500);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 7. Trip Lifecycle & Trip Closure with Platform Share & Payroll
  // ─────────────────────────────────────────────────────────────
  describe('Step 7: Trip Transit, Closure, Platform Share & Historical Immutability', () => {
    it('completes the full transit lifecycle, locks Platform Share, creates payroll record, credits wallet, and protects against future rate changes', async () => {
      // 1. Create company at 80% Driver / 20% Platform
      await companiesService.createCompany({
        name: 'Apex Logistics Ltd',
        email: 'partner@apexlogistics.com',
        driver_share_percent: 80,
        platform_share_percent: 20,
        status: 'active',
      });

      // 2. Create and accept order
      const order = await ordersService.createOrder({
        company_id: 1,
        pickup_location: 'Kochi Airport',
        drop_location: 'Infopark',
        requested_date: '2026-10-25',
        requested_time: '10:30',
      });

      const { trip } = await ordersService.acceptOrder(order.id, {
        driver_id: 7,
        trip_amount: 10000,
      });

      // 3. Upload pre-trip selfie & start trip
      await tripsService.uploadStartSelfie(trip.id, 'https://cdn.hired.com/selfies/start.jpg', { id: 7, role: 'driver' });
      const ongoingTrip = await tripsService.startTrip(trip.id, { start_selfie_url: 'https://cdn.hired.com/selfies/start.jpg' }, { id: 7, role: 'driver' });
      expect(ongoingTrip.status).toBe('ongoing');

      // 4. Log ongoing transit expense
      await tripsService.addTripExpense(trip.id, {
        expense_type: 'toll',
        amount: 250,
        description: 'Airport express toll fee',
        receipt_url: 'https://cdn.hired.com/receipts/toll.jpg',
      }, { id: 7, role: 'driver' });

      // 5. Close trip with OTP & closure selfie
      const closedTrip = await tripsService.closeTrip(trip.id, {
        otp: '123456',
        closure_selfie_url: 'https://cdn.hired.com/selfies/close.jpg',
        expenses_confirmed: true,
      });

      // Verify closed trip fields
      expect(closedTrip.status).toBe('closed');
      expect(closedTrip.driver_share_percent).toBe(80);
      expect(closedTrip.platform_share_percent).toBe(20);
      expect(closedTrip.driver_share_amount).toBe(8000);
      expect(closedTrip.platform_share_amount).toBe(2000);

      // Verify Payroll Record created with Platform Share
      expect(mockPayrollRepo.createRecord).toHaveBeenCalledWith(
        expect.objectContaining({
          trip_id: trip.id,
          driver_id: 7,
          company_id: 1,
          trip_amount: 10000,
          applied_rate: 80,
          driver_amount: 8000,
          platform_amount: 2000,
          payout_status: 'credited',
        }),
        expect.anything(),
      );

      // Verify Driver Wallet credited with exact driver earnings (₹8,000)
      expect(mockWalletService.creditWallet).toHaveBeenCalledWith(
        expect.objectContaining({
          driver_id: 7,
          amount: 8000,
          trip_id: trip.id,
        }),
        expect.anything(),
      );

      // 6. Admin modifies company split in the future to 70% Driver / 30% Platform
      await companiesService.updateSplit(1, {
        driver_share_percent: 70,
        platform_share_percent: 30,
      });

      // Verify Trip 1 report remains locked at 80% Driver / 20% Platform
      const tripReport = await tripsService.getTripReport(trip.id);
      expect(tripReport.financials.agreed_fare).toBe(10000);
      expect(tripReport.financials.driver_share_percent).toBe(80);
      expect(tripReport.financials.driver_share_amount).toBe(8000);
      expect(tripReport.financials.platform_share_percent).toBe(20);
      expect(tripReport.financials.platform_share_amount).toBe(2000);

      // Verify closedTrip snapshot was not mutated
      expect(closedTrip.driver_share_percent).toBe(80);
      expect(closedTrip.platform_share_percent).toBe(20);
      expect(closedTrip.driver_share_amount).toBe(8000);
      expect(closedTrip.platform_share_amount).toBe(2000);
    });
  });
});
