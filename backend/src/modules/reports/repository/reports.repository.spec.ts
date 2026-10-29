import { ReportsRepository } from './reports.repository';
import { pool } from '../../../shared/database/pool';

jest.mock('../../../shared/database/pool', () => ({
  pool: {
    query: jest.fn(),
  },
}));

describe('ReportsRepository - PRD 5.5 Seven Operational Reports', () => {
  let repository: ReportsRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    repository = new ReportsRepository();
  });

  describe('1. Billing Issues Report (getBillingIssues)', () => {
    it('accurately queries discrepancies between trip and statement/invoice data', async () => {
      const mockRows = [
        {
          trip_id: 101,
          trip_number: 'TRP-101',
          company_name: 'Acme Logistics',
          company_id: 5,
          trip_amount: '3500.00',
          billed_amount: '0.00',
          discrepancy_amount: '3500.00',
          discrepancy_reason: 'Unbilled closed trip (missing statement)',
          status: 'closed',
          invoice_number: null,
          created_at: '2026-10-20T10:00:00.000Z',
        },
        {
          trip_id: 102,
          trip_number: 'TRP-102',
          company_name: 'Beta Global',
          company_id: 6,
          trip_amount: '4000.00',
          billed_amount: '3200.00',
          discrepancy_amount: '800.00',
          discrepancy_reason: 'Trip fare mismatch with statement',
          status: 'draft',
          invoice_number: 'INV-2026-001',
          created_at: '2026-10-21T11:00:00.000Z',
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getBillingIssues({
        companyId: '5',
        startDate: '2026-10-01',
        endDate: '2026-10-31',
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('FROM trips t'),
        expect.arrayContaining(['5', '2026-10-01', '2026-10-31']),
      );
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        trip_id: 101,
        trip_number: 'TRP-101',
        trip_count: 1,
        trip_numbers: ['TRP-101'],
        company_name: 'Acme Logistics',
        company_id: 5,
        trip_amount: 3500,
        billed_amount: 0,
        discrepancy_amount: 3500,
        discrepancy_reason: 'Unbilled closed trip (missing statement)',
        status: 'closed',
        invoice_number: null,
        created_at: '2026-10-20T10:00:00.000Z',
      });
      expect(result[1].discrepancy_reason).toBe('Trip fare mismatch with statement');
    });

    it('identifies declined payment proofs and overdue invoices as active billing issues', async () => {
      const mockRows = [
        {
          trip_id: 201,
          trip_number: 'TRP-Y6G46G',
          company_name: 'Apex Logistics Ltd',
          company_id: 1,
          trip_amount: '6000.00',
          billed_amount: '6000.00',
          discrepancy_amount: '6000.00',
          discrepancy_reason: 'Invoice payment proof declined',
          status: 'declined',
          invoice_number: 'INV-2026-F21A5D',
          created_at: '2026-10-22T13:38:44.000Z',
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getBillingIssues({ status: 'declined' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('inv.payment_verified_at IS NOT NULL'),
        expect.arrayContaining(['declined']),
      );
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('declined');
      expect(result[0].discrepancy_reason).toBe('Invoice payment proof declined');
      expect(result[0].invoice_number).toBe('INV-2026-F21A5D');
    });

    it('consolidates multiple trips belonging to the same invoice into one record', async () => {
      const mockRows = [
        {
          trip_id: 5,
          trip_number: 'TRP-Y6G46G',
          company_name: 'Apex Logistics Ltd',
          company_id: 1,
          trip_amount: '6000.00',
          billed_amount: '6000.00',
          discrepancy_amount: '6000.00',
          discrepancy_reason: 'Invoice payment proof declined',
          status: 'declined',
          invoice_number: 'INV-2026-F21A5D',
          created_at: '2026-10-22T13:38:44.000Z',
        },
        {
          trip_id: 4,
          trip_number: 'TRP-8Z966K',
          company_name: 'Apex Logistics Ltd',
          company_id: 1,
          trip_amount: '3000.00',
          billed_amount: '3000.00',
          discrepancy_amount: '3000.00',
          discrepancy_reason: 'Invoice payment proof declined',
          status: 'declined',
          invoice_number: 'INV-2026-F21A5D',
          created_at: '2026-10-22T13:38:44.000Z',
        },
        {
          trip_id: 2,
          trip_number: 'TRP-185C19',
          company_name: 'Apex Logistics Ltd',
          company_id: 1,
          trip_amount: '1500.00',
          billed_amount: '1500.00',
          discrepancy_amount: '1500.00',
          discrepancy_reason: 'Invoice payment proof declined',
          status: 'declined',
          invoice_number: 'INV-2026-F21A5D',
          created_at: '2026-10-22T13:38:44.000Z',
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getBillingIssues();

      // All 3 trips sharing INV-2026-F21A5D are consolidated into 1 record
      expect(result).toHaveLength(1);
      expect(result[0].invoice_number).toBe('INV-2026-F21A5D');
      expect(result[0].trip_count).toBe(3);
      expect(result[0].trip_numbers).toEqual(['TRP-Y6G46G', 'TRP-8Z966K', 'TRP-185C19']);
      expect(result[0].trip_amount).toBe(10500);
      expect(result[0].billed_amount).toBe(10500);
      expect(result[0].discrepancy_amount).toBe(10500);
      expect(result[0].discrepancy_reason).toBe('Invoice payment proof declined');
      expect(result[0].status).toBe('declined');
    });
  });

  describe('2. Driver Delay Report (getDriverDelays)', () => {
    it('aggregates assigned trips, delayed trips, avg delay, and on-time percentage', async () => {
      const mockRows = [
        {
          driver_id: 12,
          driver_name: 'John Doe',
          driver_phone: '+919876543210',
          assigned_trips: 10,
          delayed_trips: 3,
          avg_delay_minutes: 24.5,
          on_time_percentage: 70.0,
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getDriverDelays({ driverId: '12' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY delayed_trips DESC'),
        expect.arrayContaining(['12']),
      );
      expect(result).toHaveLength(1);
      expect(result[0].delayed_trips).toBe(3);
      expect(result[0].on_time_percentage).toBe(70.0);
      expect(result[0].avg_delay_minutes).toBe(24.5);
    });
  });

  describe('3. Company Performance Report (getCompanyPerformance)', () => {
    it('calculates company order volume, acceptance %, closed trips, and on-time fulfillment %', async () => {
      const mockRows = [
        {
          company_id: 8,
          company_name: 'Kerala Freightways',
          total_orders: 50,
          accepted_percentage: 92.0,
          closed_trips: 45,
          on_time_fulfillment_percentage: 95.5,
          total_spend: 185000,
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getCompanyPerformance({ companyId: '8' });

      expect(pool.query).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].total_orders).toBe(50);
      expect(result[0].accepted_percentage).toBe(92.0);
      expect(result[0].on_time_fulfillment_percentage).toBe(95.5);
    });
  });

  describe('4. Driver Payout Report (getDriverPayouts)', () => {
    it('aggregates per-driver closed trips, total earned, pending payouts, and credited payouts', async () => {
      const mockRows = [
        {
          driver_id: 15,
          driver_name: 'Suresh Kumar',
          driver_phone: '+919988776655',
          closed_trips: 18,
          total_earned: 45000,
          pending_payouts: 5000,
          credited_payouts: 40000,
          wallet_balance: 3500,
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getDriverPayouts({ driverId: '15' });

      expect(pool.query).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].total_earned).toBe(45000);
      expect(result[0].pending_payouts).toBe(5000);
      expect(result[0].credited_payouts).toBe(40000);
    });
  });

  describe('5. Trip Report (getTripReport)', () => {
    it('supports live (ongoing) filtering', async () => {
      const mockRows = [
        {
          trip_id: 201,
          trip_number: 'TRP-LIVE-201',
          company_name: 'Apex Trans',
          driver_name: 'Ramesh Patel',
          route: 'Kochi Airport → Marine Drive',
          pickup_location: 'Kochi Airport',
          drop_location: 'Marine Drive',
          trip_amount: 1800,
          status: 'ongoing',
          start_time: '2026-10-27T08:00:00.000Z',
          end_time: null,
          created_at: '2026-10-27T07:45:00.000Z',
          duration_minutes: 45,
          distance_km: 32.5,
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getTripReport({ filter: 'live' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("t.status = 'ongoing'"),
        [],
      );
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('ongoing');
    });

    it('supports daily filtering', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      await repository.getTripReport({ filter: 'daily' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('t.created_at >= CURRENT_DATE'),
        [],
      );
    });

    it('supports monthly filtering', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      await repository.getTripReport({ filter: 'monthly' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("DATE_TRUNC('month', t.created_at) = DATE_TRUNC('month', CURRENT_DATE)"),
        [],
      );
    });
  });

  describe('6. Order Report (getOrderReport)', () => {
    it('returns orders with status, source channel, and outcome trip reference', async () => {
      const mockRows = [
        {
          order_id: 301,
          order_number: 'ORD-301',
          company_name: 'Metro Wholesale',
          company_id: 11,
          source: 'portal',
          pickup_location: 'Kalamassery',
          drop_location: 'Aluva',
          requested_date: '2026-10-27',
          requested_time: '14:30:00',
          vehicle_type: 'truck_14ft',
          passenger_count: 2,
          estimated_amount: 2200,
          status: 'accepted',
          rejection_reason: null,
          trip_number: 'TRP-301',
          trip_status: 'ongoing',
          created_at: '2026-10-27T09:00:00.000Z',
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getOrderReport({ source: 'portal', status: 'accepted' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('LOWER(o.source) = $1'),
        expect.arrayContaining(['portal', 'accepted']),
      );
      expect(result).toHaveLength(1);
      expect(result[0].source).toBe('portal');
      expect(result[0].trip_number).toBe('TRP-301');
    });
  });

  describe('7. Driver Work Report (getDriverWork)', () => {
    it('aggregates staff activity: online hours, active days, completed trips, distance, and fares', async () => {
      const mockRows = [
        {
          driver_id: 20,
          driver_name: 'Anil Nair',
          driver_phone: '+919447001122',
          trips_completed: 42,
          total_fares: 84000,
          total_distance_km: 1250,
          active_days: 22,
          total_hours_online: 145.5,
          total_driver_earnings: 25200,
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const result = await repository.getDriverWork({ driverId: '20' });

      expect(pool.query).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].trips_completed).toBe(42);
      expect(result[0].total_fares).toBe(84000);
      expect(result[0].active_days).toBe(22);
      expect(result[0].total_hours_online).toBe(145.5);
    });
  });
});
