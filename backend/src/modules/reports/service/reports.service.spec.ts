import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { ReportsRepository } from '../repository/reports.repository';

describe('ReportsService - PRD 5.5 Operational Reports Delegation', () => {
  let service: ReportsService;
  let repository: jest.Mocked<ReportsRepository>;

  beforeEach(async () => {
    const mockRepo = {
      getMetrics: jest.fn(),
      getBillingIssues: jest.fn(),
      getDriverDelays: jest.fn(),
      getCompanyPerformance: jest.fn(),
      getDriverPayouts: jest.fn(),
      getTripReport: jest.fn(),
      getOrderReport: jest.fn(),
      getDriverWork: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: ReportsRepository,
          useValue: mockRepo,
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
    repository = module.get(ReportsRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('delegates getDashboardMetrics to repository', async () => {
    const mockMetrics = {
      totalOrders: 10,
      totalTrips: 8,
      activeDrivers: 5,
      activeCompanies: 3,
      totalRevenue: 25000,
      totalDriverPayouts: 7500,
    };
    repository.getMetrics.mockResolvedValueOnce(mockMetrics);

    const res = await service.getDashboardMetrics();
    expect(repository.getMetrics).toHaveBeenCalled();
    expect(res).toEqual(mockMetrics);
  });

  it('delegates getBillingIssues to repository', async () => {
    repository.getBillingIssues.mockResolvedValueOnce([
      {
        trip_id: 1,
        trip_number: 'TRP-1',
        company_name: 'Co A',
        company_id: 1,
        trip_amount: 1000,
        billed_amount: 0,
        discrepancy_amount: 1000,
        discrepancy_reason: 'Unbilled closed trip',
        status: 'closed',
      },
    ]);

    const res = await service.getBillingIssues({ companyId: '1' });
    expect(repository.getBillingIssues).toHaveBeenCalledWith({ companyId: '1' });
    expect(res).toHaveLength(1);
  });

  it('delegates getDriverDelays to repository', async () => {
    repository.getDriverDelays.mockResolvedValueOnce([
      {
        driver_id: 2,
        driver_name: 'Driver B',
        driver_phone: '123',
        assigned_trips: 5,
        delayed_trips: 1,
        avg_delay_minutes: 15,
        on_time_percentage: 80,
      },
    ]);

    const res = await service.getDriverDelays({});
    expect(repository.getDriverDelays).toHaveBeenCalledWith({});
    expect(res[0].driver_name).toBe('Driver B');
  });

  it('delegates getCompanyPerformance to repository', async () => {
    repository.getCompanyPerformance.mockResolvedValueOnce([
      {
        company_id: 3,
        company_name: 'Co C',
        total_orders: 20,
        accepted_percentage: 95,
        closed_trips: 19,
        on_time_fulfillment_percentage: 100,
        total_spend: 50000,
      },
    ]);

    const res = await service.getCompanyPerformance({});
    expect(repository.getCompanyPerformance).toHaveBeenCalledWith({});
    expect(res[0].company_name).toBe('Co C');
  });

  it('delegates getDriverPayouts to repository', async () => {
    repository.getDriverPayouts.mockResolvedValueOnce([
      {
        driver_id: 4,
        driver_name: 'Driver D',
        driver_phone: '456',
        closed_trips: 12,
        total_earned: 36000,
        pending_payouts: 6000,
        credited_payouts: 30000,
        wallet_balance: 1000,
      },
    ]);

    const res = await service.getDriverPayouts({});
    expect(repository.getDriverPayouts).toHaveBeenCalledWith({});
    expect(res[0].total_earned).toBe(36000);
  });

  it('delegates getTripReport to repository', async () => {
    repository.getTripReport.mockResolvedValueOnce([
      {
        trip_id: 5,
        trip_number: 'TRP-5',
        company_name: 'Co E',
        driver_name: 'Driver E',
        route: 'Origin → Dest',
        pickup_location: 'Origin',
        drop_location: 'Dest',
        trip_amount: 1500,
        status: 'ongoing',
        start_time: '2026-10-27T08:00:00Z',
        end_time: null,
        created_at: '2026-10-27T07:50:00Z',
        duration_minutes: 30,
        distance_km: 20,
      },
    ]);

    const res = await service.getTripReport({ filter: 'live' });
    expect(repository.getTripReport).toHaveBeenCalledWith({ filter: 'live' });
    expect(res[0].status).toBe('ongoing');
  });

  it('delegates getOrderReport to repository', async () => {
    repository.getOrderReport.mockResolvedValueOnce([
      {
        order_id: 6,
        order_number: 'ORD-6',
        company_name: 'Co F',
        company_id: 6,
        source: 'portal',
        pickup_location: 'Loc A',
        drop_location: 'Loc B',
        requested_date: '2026-10-27',
        requested_time: '10:00',
        vehicle_type: 'car',
        passenger_count: 1,
        estimated_amount: 800,
        status: 'received',
        rejection_reason: null,
        trip_number: null,
        created_at: '2026-10-27T09:00:00Z',
      },
    ]);

    const res = await service.getOrderReport({ source: 'portal' });
    expect(repository.getOrderReport).toHaveBeenCalledWith({ source: 'portal' });
    expect(res[0].source).toBe('portal');
  });

  it('delegates getDriverWork to repository', async () => {
    repository.getDriverWork.mockResolvedValueOnce([
      {
        driver_id: 7,
        driver_name: 'Driver G',
        driver_phone: '789',
        trips_completed: 15,
        total_fares: 30000,
        total_distance_km: 450,
        active_days: 10,
        total_hours_online: 50,
        total_driver_earnings: 9000,
      },
    ]);

    const res = await service.getDriverWork({});
    expect(repository.getDriverWork).toHaveBeenCalledWith({});
    expect(res[0].trips_completed).toBe(15);
  });
});
