import { TripsRepository } from './trips.repository';
import { pool } from '../../../shared/database/pool';

// Exercise the real repository SQL against the fallback without opening a database connection.
jest.mock('pg', () => ({
  types: { setTypeParser: jest.fn() },
  Pool: jest.fn().mockImplementation(() => ({
    query: jest.fn().mockRejectedValue(Object.assign(new Error('Test database unavailable'), { code: 'ECONNREFUSED' })),
    end: jest.fn(),
    on: jest.fn(),
  })),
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
