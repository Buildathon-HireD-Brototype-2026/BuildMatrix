import { TripsRepository } from './trips.repository';
import { pool } from '../../../shared/database/pool';

interface MockCompany {
  id: number;
  name: string;
}

interface MockOrder {
  id: number;
  company_id: number;
  order_number?: string;
  pickup_location: string;
  drop_location: string;
}

interface MockTrip {
  id: number;
  trip_number: string;
  order_id: number;
  driver_id: number;
  driver_name?: string;
  status: string;
  trip_amount?: number;
}

interface MockExpense {
  id: number;
  trip_id: number;
  expense_type: string;
  amount: number;
}

const mockCompanies: MockCompany[] = [
  { id: 1, name: 'Apex Logistics Ltd' },
];

const mockOrders: MockOrder[] = [
  { id: 1, order_number: 'ORD-2026-1011', company_id: 1, pickup_location: 'Kochi Container Terminal, Willingdon Island, Kerala', drop_location: 'Calicut Distribution Hub, Kozhikode, Kerala' },
  { id: 2, order_number: 'ORD-2026-1012', company_id: 1, pickup_location: 'Aluva Industrial Estate, Kochi, Kerala', drop_location: 'Palakkad Industrial Corridor, Kerala' },
  { id: 3, order_number: 'ORD-2026-1013', company_id: 1, pickup_location: 'Kottayam Logistics Center, Kerala', drop_location: 'Ernakulam South Freight Depot, Kochi, Kerala' },
];

const mockTrips: MockTrip[] = [
  { id: 101, trip_number: 'TRP-2026-1011', order_id: 1, driver_id: 1, driver_name: 'Sidharth T', status: 'completed', trip_amount: 3500 },
  { id: 102, trip_number: 'TRP-2026-1012', order_id: 2, driver_id: 2, driver_name: 'Demo Driver', status: 'completed', trip_amount: 4200 },
  { id: 103, trip_number: 'TRP-2026-1013', order_id: 3, driver_id: 1, driver_name: 'Sidharth T', status: 'completed', trip_amount: 2800 },
];

const mockExpenses: MockExpense[] = [];

jest.mock('../../../shared/database/pool', () => ({
  pool: {
    query: jest.fn().mockImplementation(async (sql: string, params: any[] = []) => {
      const upper = sql.toUpperCase();

      // INSERT INTO companies
      if (upper.startsWith('INSERT INTO COMPANIES')) {
        mockCompanies.push({ id: params[0], name: params[1] });
        return { rows: [], rowCount: 1 };
      }

      // INSERT INTO orders
      if (upper.startsWith('INSERT INTO ORDERS')) {
        mockOrders.push({
          id: params[0],
          company_id: params[1],
          pickup_location: params[2],
          drop_location: params[3],
        });
        return { rows: [], rowCount: 1 };
      }

      // INSERT INTO trips
      if (upper.startsWith('INSERT INTO TRIPS')) {
        if (params.length >= 7) {
          mockTrips.push({
            id: params[0],
            trip_number: params[1],
            order_id: params[2],
            driver_id: params[3],
            driver_name: params[4],
            status: params[5],
            trip_amount: params[6],
          });
        } else {
          mockTrips.push({
            id: params[0],
            trip_number: params[1],
            order_id: params[2],
            driver_id: params[3],
            status: params[4],
            trip_amount: params[5],
          });
        }
        return { rows: [], rowCount: 1 };
      }

      // INSERT INTO trip_expenses
      if (upper.startsWith('INSERT INTO TRIP_EXPENSES')) {
        mockExpenses.push({
          id: params[0],
          trip_id: params[1],
          expense_type: params[2],
          amount: params[3],
        });
        return { rows: [], rowCount: 1 };
      }

      // SELECT trip_expenses
      if (upper.includes('FROM TRIP_EXPENSES')) {
        const tripId = Number(params[0]);
        const matching = mockExpenses.filter((e) => e.trip_id === tripId);
        return { rows: matching, rowCount: matching.length };
      }

      // Helper to enrich a trip with joined order & company data
      const enrichTrip = (t: MockTrip) => {
        const order = mockOrders.find((o) => o.id === t.order_id);
        const company = order ? mockCompanies.find((c) => c.id === order.company_id) : null;
        return {
          ...t,
          order_number: order?.order_number,
          pickup_location: order?.pickup_location || null,
          drop_location: order?.drop_location || null,
          company_id: company?.id ?? null,
          company_name: company?.name ?? null,
          driver_name: t.driver_name || (t.driver_id === 1 ? 'Sidharth T' : t.driver_id === 2 ? 'Demo Driver' : null),
        };
      };

      // SELECT findByCompanyId
      if (upper.includes('WHERE O.COMPANY_ID = $1')) {
        const companyId = Number(params[0]);
        const rows = mockTrips
          .map(enrichTrip)
          .filter((t) => t.company_id === companyId)
          .sort((a, b) => b.id - a.id);
        return { rows, rowCount: rows.length };
      }

      // SELECT findByDriverId
      if (upper.includes('WHERE T.DRIVER_ID = $1')) {
        const driverId = Number(params[0]);
        const rows = mockTrips
          .map(enrichTrip)
          .filter((t) => t.driver_id === driverId)
          .sort((a, b) => b.id - a.id);
        return { rows, rowCount: rows.length };
      }

      // SELECT findById
      if (upper.includes('WHERE (T.ID::TEXT = $1 OR T.TRIP_NUMBER = $1)') || upper.includes('WHERE T.TRIP_NUMBER = $1')) {
        const val = String(params[0]);
        const trip = mockTrips.find((t) => String(t.id) === val || t.trip_number === val);
        const rows = trip ? [enrichTrip(trip)] : [];
        return { rows, rowCount: rows.length };
      }

      // SELECT findAll
      if (upper.includes('FROM TRIPS T') && upper.includes('ORDER BY T.ID DESC')) {
        const rows = mockTrips.map(enrichTrip).sort((a, b) => b.id - a.id);
        return { rows, rowCount: rows.length };
      }

      return { rows: [], rowCount: 0 };
    }),
    connect: jest.fn(),
    on: jest.fn(),
    end: jest.fn(),
  },
}));

describe('COM-301 trip repository in-memory compatibility', () => {
  const repository = new TripsRepository();

  beforeAll(async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await pool.query('INSERT INTO companies (id, name) VALUES ($1, $2)', [9001, 'Other Company']);
      await pool.query(
        'INSERT INTO orders (id, company_id, pickup_location, drop_location) VALUES ($1, $2, $3, $4)',
        [9001, 9001, 'Other pickup', 'Other destination'],
      );
      await pool.query(
        'INSERT INTO trips (id, trip_number, order_id, driver_id, driver_name, status, trip_amount) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [9001, 'TRP-OTHER-9001', 9001, 1, 'Historical driver name', 'completed', 4000],
      );
      await pool.query(
        'INSERT INTO trips (id, trip_number, order_id, driver_id, status, trip_amount) VALUES ($1, $2, $3, $4, $5, $6)',
        [9002, 'TRP-ORPHAN-9002', 9999, 1, 'completed', 1000],
      );
      await pool.query(
        'INSERT INTO trip_expenses (id, trip_id, expense_type, amount) VALUES ($1, $2, $3, $4)',
        [9003, 9001, 'toll', 125],
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('joins company, route and current driver name for historical trips without driver snapshots', async () => {
    const trips = await repository.findByCompanyId(1);
    expect(trips.map((trip) => trip.id)).toEqual([103, 102, 101]);
    expect(trips.every((trip) => trip.company_id === 1 && trip.driver_name && trip.pickup_location && trip.drop_location)).toBe(true);
  });

  it('isolates companies using order ownership and excludes orphaned trips', async () => {
    const trips = await repository.findByCompanyId(9001);
    expect(trips.map((trip) => trip.id)).toEqual([9001]);
    expect(trips[0]).toMatchObject({ company_id: 9001, driver_name: 'Historical driver name' });
    expect(await repository.findByCompanyId(9999)).toEqual([]);
  });

  it.each([9001, '9001', 'TRP-OTHER-9001'])('looks up the exact trip by %s and loads its expenses', async (id) => {
    const trip = await repository.findById(id);
    expect(trip).toMatchObject({
      id: 9001, company_id: 9001, pickup_location: 'Other pickup',
      drop_location: 'Other destination', driver_name: 'Historical driver name',
    });
    expect(trip?.expenses).toEqual([expect.objectContaining({ id: 9003, trip_id: 9001, amount: 125 })]);
  });

  it.each([9999, 'TRP-NOT-FOUND'])('returns null for unknown trip %s', async (id) => {
    expect(await repository.findById(id)).toBeNull();
  });

  it('does not invent company ownership for orphaned trips', async () => {
    expect(await repository.findById(9002)).toMatchObject({ id: 9002, company_id: null });
  });

  it('preserves driver trip filtering and admin all-trips reads', async () => {
    expect((await repository.findByDriverId(2)).map((trip) => trip.id)).toEqual([102]);
    expect((await repository.findAll()).map((trip) => trip.id)).toEqual([9002, 9001, 103, 102, 101]);
  });
});
