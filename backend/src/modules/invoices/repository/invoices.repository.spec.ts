import { InvoicesRepository } from './invoices.repository';
import { BadRequestException } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';

jest.mock('../../../shared/database/pool', () => ({
  pool: {
    query: jest.fn(),
    connect: jest.fn(),
  },
}));

describe('InvoicesRepository - Financial Breakdowns on Monthly Statements (Issue #63)', () => {
  let repository: InvoicesRepository;
  let mockClient: any;

  beforeEach(() => {
    jest.clearAllMocks();
    repository = new InvoicesRepository();

    mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    (pool.connect as jest.Mock).mockResolvedValue(mockClient);
  });

  describe('consolidateStatement', () => {
    it('accurately calculates and persists total_driver_share, total_platform_share, and trip-wise applied_rate', async () => {
      // 1. Mock closed/completed trips query
      const mockTripsFromDb = [
        {
          id: 101,
          trip_number: 'TRP-101',
          trip_amount: '10000.00',
          driver_share_percent: '80.00',
          platform_share_percent: '20.00',
          driver_share_amount: '8000.00',
          platform_share_amount: '2000.00',
          expenses_amount: '250.00',
          order_number: 'ORD-1',
          pickup_location: 'Kochi Airport',
          drop_location: 'Infopark Kakkanad',
        },
        {
          id: 102,
          trip_number: 'TRP-102',
          trip_amount: '5000.00',
          driver_share_percent: '70.00',
          platform_share_percent: '30.00',
          driver_share_amount: '3500.00',
          platform_share_amount: '1500.00',
          expenses_amount: '100.00',
          order_number: 'ORD-2',
          pickup_location: 'Aluva',
          drop_location: 'Edappally',
        },
      ];

      mockClient.query.mockImplementation(async (sql: string, params: any[]) => {
        if (sql.includes('SELECT t.id, t.trip_number, t.trip_amount')) {
          return { rows: mockTripsFromDb };
        }
        if (sql.includes('SELECT * FROM monthly_statements WHERE company_id = $1')) {
          return { rows: [] }; // No existing statement -> insert new
        }
        if (sql.includes('INSERT INTO monthly_statements')) {
          // Verify total_driver_share (8000 + 3500 = 11500) and total_platform_share (2000 + 1500 = 3500) are passed
          expect(params[7]).toBe(11500.00); // total_driver_share
          expect(params[8]).toBe(3500.00);  // total_platform_share
          return {
            rows: [
              {
                id: 1,
                company_id: params[0],
                month: params[1],
                year: params[2],
                total_trips: params[3],
                total_amount: params[4],
                total_expenses: params[5],
                net_amount: params[6],
                total_driver_share: params[7],
                total_platform_share: params[8],
                status: 'draft',
                created_by: params[9],
              },
            ],
          };
        }
        if (sql.includes('INSERT INTO statement_trips')) {
          return { rows: [] };
        }
        return { rows: [] };
      });

      const statement = await repository.consolidateStatement(1, 10, 2026, 1);

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();

      expect(statement.total_trips).toBe(2);
      expect(statement.total_amount).toBe(15000.00);
      expect(statement.total_expenses).toBe(350.00);
      expect(statement.net_amount).toBe(15350.00);
      expect(statement.total_driver_share).toBe(11500.00);
      expect(statement.total_platform_share).toBe(3500.00);

      // Verify trip 101 inserted into statement_trips with applied_rate, driver_share_amount, platform_share_amount
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO statement_trips'),
        [1, 101, 10000, 80, 8000, 2000],
      );

      // Verify trip 102 inserted into statement_trips
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO statement_trips'),
        [1, 102, 5000, 70, 3500, 1500],
      );
    });

    it('updates existing statement with new financial splits on re-consolidation', async () => {
      const mockTripsFromDb = [
        {
          id: 101,
          trip_number: 'TRP-101',
          trip_amount: '10000.00',
          driver_share_percent: '80.00',
          platform_share_percent: '20.00',
          driver_share_amount: '8000.00',
          platform_share_amount: '2000.00',
          expenses_amount: '0.00',
        },
      ];

      mockClient.query.mockImplementation(async (sql: string, params: any[]) => {
        if (sql.includes('SELECT t.id, t.trip_number, t.trip_amount')) {
          return { rows: mockTripsFromDb };
        }
        if (sql.includes('SELECT * FROM monthly_statements WHERE company_id = $1')) {
          return { rows: [{ id: 99, status: 'draft' }] }; // Existing statement
        }
        if (sql.includes('UPDATE monthly_statements')) {
          expect(params[4]).toBe(8000.00); // total_driver_share
          expect(params[5]).toBe(2000.00); // total_platform_share
          return {
            rows: [
              {
                id: 99,
                total_trips: params[0],
                total_amount: params[1],
                total_expenses: params[2],
                net_amount: params[3],
                total_driver_share: params[4],
                total_platform_share: params[5],
                status: 'draft',
              },
            ],
          };
        }
        return { rows: [] };
      });

      const statement = await repository.consolidateStatement(1, 10, 2026, 1);
      expect(statement.total_driver_share).toBe(8000.00);
      expect(statement.total_platform_share).toBe(2000.00);
    });

    it('throws BadRequestException when attempting to re-consolidate a verified or published statement', async () => {
      mockClient.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT t.id, t.trip_number, t.trip_amount')) {
          return { rows: [] };
        }
        if (sql.includes('SELECT * FROM monthly_statements WHERE company_id = $1')) {
          return { rows: [{ id: 99, status: 'verified' }] };
        }
        return { rows: [] };
      });

      await expect(repository.consolidateStatement(1, 10, 2026, 1)).rejects.toThrow(BadRequestException);
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('findStatementDetails', () => {
    it('returns statement details with aggregated totals and trip-wise applied_rate', async () => {
      const rawStmt = {
        id: 1,
        company_id: 1,
        company_name: 'Apex Logistics Ltd',
        total_amount: '10000.00',
        total_expenses: '200.00',
        net_amount: '10200.00',
        total_driver_share: '8000.00',
        total_platform_share: '2000.00',
        status: 'published',
        created_by: 1,
      };

      const rawTrips = [
        {
          id: 101,
          trip_number: 'TRP-101',
          statement_trip_amount: '10000.00',
          applied_rate: '80.00',
          st_driver_share_amount: '8000.00',
          st_platform_share_amount: '2000.00',
          status: 'completed',
        },
      ];

      (pool.query as jest.Mock).mockImplementation(async (sql: string) => {
        if (sql.includes('FROM monthly_statements ms')) {
          return { rows: [rawStmt] };
        }
        if (sql.includes('FROM statement_verifications sv')) {
          return { rows: [] };
        }
        if (sql.includes('FROM statement_trips st')) {
          return { rows: rawTrips };
        }
        return { rows: [] };
      });

      const details = await repository.findStatementDetails(1);

      expect(details).toBeDefined();
      expect(details.total_driver_share).toBe(8000.00);
      expect(details.total_platform_share).toBe(2000.00);
      expect(details.trips).toHaveLength(1);
      expect(details.trips[0].applied_rate).toBe(80.00);
      expect(details.trips[0].driver_share_amount).toBe(8000.00);
      expect(details.trips[0].platform_share_amount).toBe(2000.00);
    });
  });
});
