import { Test, TestingModule } from '@nestjs/testing';
import { ReportsController } from './reports.controller';
import { ReportsService } from '../service/reports.service';
import { MESSAGES } from '../../../shared/constants/messages';

describe('ReportsController - PRD 5.5 Endpoints', () => {
  let controller: ReportsController;
  let service: jest.Mocked<ReportsService>;

  beforeEach(async () => {
    const mockService = {
      getDashboardMetrics: jest.fn(),
      getBillingIssues: jest.fn(),
      getDriverDelays: jest.fn(),
      getCompanyPerformance: jest.fn(),
      getDriverPayouts: jest.fn(),
      getTripReport: jest.fn(),
      getOrderReport: jest.fn(),
      getDriverWork: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        {
          provide: ReportsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<ReportsController>(ReportsController);
    service = module.get(ReportsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('GET /metrics returns system KPI metrics', async () => {
    const mockData = {
      totalOrders: 10,
      totalTrips: 5,
      activeDrivers: 3,
      activeCompanies: 2,
      totalRevenue: 20000,
      totalDriverPayouts: 6000,
    };
    service.getDashboardMetrics.mockResolvedValueOnce(mockData as any);

    const result = await controller.getDashboardMetrics();
    expect(result).toEqual({
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: mockData,
    });
  });

  it('GET /billing-issues returns non-empty discrepancy list', async () => {
    const mockData = [
      {
        trip_id: 10,
        trip_number: 'TRP-10',
        company_name: 'Fast Logistics',
        company_id: 2,
        trip_amount: 5000,
        billed_amount: 0,
        discrepancy_amount: 5000,
        discrepancy_reason: 'Unbilled closed trip (missing statement)',
        status: 'closed',
      },
    ];
    service.getBillingIssues.mockResolvedValueOnce(mockData);

    const result = await controller.getBillingIssues({ status: 'closed' });
    expect(service.getBillingIssues).toHaveBeenCalledWith({ status: 'closed' });
    expect(result).toEqual({
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: mockData,
    });
  });

  it('GET /driver-delays returns delayed driver analytics', async () => {
    const mockData = [
      {
        driver_id: 1,
        driver_name: 'Driver 1',
        driver_phone: '111',
        assigned_trips: 12,
        delayed_trips: 4,
        avg_delay_minutes: 18.5,
        on_time_percentage: 66.7,
      },
    ];
    service.getDriverDelays.mockResolvedValueOnce(mockData);

    const result = await controller.getDriverDelays({ driverId: '1' });
    expect(service.getDriverDelays).toHaveBeenCalledWith({ driverId: '1' });
    expect(result.data).toHaveLength(1);
    expect(result.data[0].delayed_trips).toBe(4);
  });

  it('GET /company-performance returns company volume and fulfillment metrics', async () => {
    const mockData = [
      {
        company_id: 1,
        company_name: 'Alpha Ltd',
        total_orders: 100,
        accepted_percentage: 95.0,
        closed_trips: 92,
        on_time_fulfillment_percentage: 98.0,
        total_spend: 350000,
      },
    ];
    service.getCompanyPerformance.mockResolvedValueOnce(mockData);

    const result = await controller.getCompanyPerformance({});
    expect(service.getCompanyPerformance).toHaveBeenCalled();
    expect(result.data[0].company_name).toBe('Alpha Ltd');
  });

  it('GET /driver-payouts returns per-driver payout records', async () => {
    const mockData = [
      {
        driver_id: 1,
        driver_name: 'Driver 1',
        driver_phone: '111',
        closed_trips: 20,
        total_earned: 50000,
        pending_payouts: 5000,
        credited_payouts: 45000,
        wallet_balance: 10000,
      },
    ];
    service.getDriverPayouts.mockResolvedValueOnce(mockData);

    const result = await controller.getDriverPayouts({});
    expect(service.getDriverPayouts).toHaveBeenCalled();
    expect(result.data[0].total_earned).toBe(50000);
  });

  it('GET /trips returns trip operational reports with live filter', async () => {
    const mockData = [
      {
        trip_id: 101,
        trip_number: 'TRP-101',
        company_name: 'Alpha Ltd',
        driver_name: 'Driver 1',
        route: 'Kochi → Calicut',
        pickup_location: 'Kochi',
        drop_location: 'Calicut',
        trip_amount: 3200,
        status: 'ongoing',
        start_time: '2026-10-27T10:00:00Z',
        end_time: null,
        created_at: '2026-10-27T09:30:00Z',
        duration_minutes: 180,
        distance_km: 190,
      },
    ];
    service.getTripReport.mockResolvedValueOnce(mockData);

    const result = await controller.getTripReport({ filter: 'live' });
    expect(service.getTripReport).toHaveBeenCalledWith({ filter: 'live' });
    expect(result.data[0].status).toBe('ongoing');
  });

  it('GET /orders returns order reports with channel source and outcomes', async () => {
    const mockData = [
      {
        order_id: 501,
        order_number: 'ORD-501',
        company_name: 'Alpha Ltd',
        company_id: 1,
        source: 'portal' as const,
        pickup_location: 'Hub A',
        drop_location: 'Hub B',
        requested_date: '2026-10-27',
        requested_time: '12:00',
        vehicle_type: 'van',
        passenger_count: 1,
        estimated_amount: 1500,
        status: 'accepted',
        rejection_reason: null,
        trip_number: 'TRP-101',
        trip_status: 'ongoing',
        created_at: '2026-10-27T09:00:00Z',
      },
    ];
    service.getOrderReport.mockResolvedValueOnce(mockData);

    const result = await controller.getOrderReport({ source: 'portal' });
    expect(service.getOrderReport).toHaveBeenCalledWith({ source: 'portal' });
    expect(result.data[0].source).toBe('portal');
  });

  it('GET /driver-work returns staff activity and hours online', async () => {
    const mockData = [
      {
        driver_id: 1,
        driver_name: 'Driver 1',
        driver_phone: '111',
        trips_completed: 25,
        total_fares: 55000,
        total_distance_km: 800,
        active_days: 15,
        total_hours_online: 90.5,
        total_driver_earnings: 16500,
      },
    ];
    service.getDriverWork.mockResolvedValueOnce(mockData);

    const result = await controller.getDriverWork({});
    expect(service.getDriverWork).toHaveBeenCalled();
    expect(result.data[0].trips_completed).toBe(25);
  });
});
