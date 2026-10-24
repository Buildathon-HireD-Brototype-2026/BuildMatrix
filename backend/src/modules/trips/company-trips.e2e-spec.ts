import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import request from 'supertest';
import { jwtConfig } from '../../config/jwt.config';
import { JwtStrategy } from '../auth/jwt.strategy';
import { HttpExceptionFilter } from '../../shared/filters/http-exception.filter';
import { TransformInterceptor } from '../../shared/interceptors/transform.interceptor';
import { CompanyTripsController } from './controller/company-trips.controller';
import { TripsController } from './controller/trips.controller';
import { TripsService } from './service/trips.service';
import { TripsRepository } from './repository/trips.repository';
import { OtpsService } from '../otps/service/otps.service';
import { Trip } from './model/trips.model';

jest.mock('../../shared/database/pool', () => ({ pool: { query: jest.fn() } }));

describe('COM-301 company trip HTTP access', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const route = '/api/v1/company/trips';
  const completed: Trip = {
    id: 101,
    trip_number: 'TRP-COMPANY-101',
    order_id: 11,
    order_number: 'ORD-COMPANY-11',
    company_id: 5,
    driver_id: 7,
    driver_name: 'Test Driver',
    driver_phone: 'private-phone',
    driver_license_number: 'private-license',
    driver_license_expiry: '2028-01-01',
    driver_address: 'private-address',
    driver_snapshot: { email: 'private@example.test' },
    pickup_location: 'Company warehouse',
    drop_location: 'Delivery depot',
    trip_amount: 2500,
    status: 'completed',
    start_time: new Date('2026-10-20T10:00:00Z'),
    end_time: new Date('2026-10-20T12:00:00Z'),
    created_at: new Date('2026-10-20T09:00:00Z'),
    updated_at: new Date('2026-10-20T12:00:00Z'),
    closing_otp: '123456',
    expenses: [{ id: 1, trip_id: 101, expense_type: 'toll', amount: 100, created_at: '2026-10-20' }],
  };
  const fixtures: Trip[] = [
    completed,
    { ...completed, id: 102, trip_number: 'TRP-ONGOING-102', status: 'ongoing', end_time: undefined },
    { ...completed, id: 103, trip_number: 'TRP-OTHER-103', company_id: 6 },
    { ...completed, id: 104, trip_number: 'TRP-ORPHAN-104', company_id: null },
  ];
  const repository = {
    findById: jest.fn(),
    findByCompanyId: jest.fn(),
    findAll: jest.fn(),
    findByDriverId: jest.fn(),
    resolveDriverId: jest.fn(),
    create: jest.fn(),
    assignDriver: jest.fn(),
    startTrip: jest.fn(),
    updateStartSelfie: jest.fn(),
    completeTrip: jest.fn(),
    addExpense: jest.fn(),
    cancelTrip: jest.fn(),
  };
  const token = (role = 'partner', companyId: unknown = 5) =>
    jwt.sign({ sub: 20, role, company_id: companyId });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret: jwtConfig().accessSecret })],
      controllers: [CompanyTripsController, TripsController],
      providers: [
        JwtStrategy,
        TripsService,
        { provide: TripsRepository, useValue: repository },
        { provide: OtpsService, useValue: { verifyOtp: jest.fn() } },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();
    jwt = module.get(JwtService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findById.mockImplementation(async (id: string) => {
      const trip = fixtures.find((item) => String(item.id) === id || item.trip_number === id);
      return trip ? structuredClone(trip) : null;
    });
    repository.findByCompanyId.mockImplementation(async (companyId: number) =>
      structuredClone(fixtures.filter((trip) => trip.company_id === companyId)));
    repository.findAll.mockResolvedValue(structuredClone(fixtures));
    repository.resolveDriverId.mockResolvedValue(7);
    repository.findByDriverId.mockResolvedValue([structuredClone(completed)]);
  });

  afterAll(async () => { await app?.close(); });

  it.each(['', '/101', '/101/report'])('requires authentication for %s', async (suffix) => {
    await request(app.getHttpServer()).get(route + suffix).expect(401);
    expect(repository.findById).not.toHaveBeenCalled();
    expect(repository.findByCompanyId).not.toHaveBeenCalled();
  });

  it('rejects an invalid JWT', async () => {
    await request(app.getHttpServer()).get(route).set('Authorization', 'Bearer invalid').expect(401);
  });

  it.each(['driver', 'admin', 'manager', 'unknown'])('rejects %s on the company API', async (role) => {
    for (const suffix of ['', '/101', '/101/report']) {
      await request(app.getHttpServer()).get(route + suffix)
        .set('Authorization', `Bearer ${token(role)}`).expect(403);
    }
    expect(repository.findById).not.toHaveBeenCalled();
    expect(repository.findByCompanyId).not.toHaveBeenCalled();
  });

  it.each([null, 0, -1, '', 'invalid', 1.5])('rejects missing/invalid company %s on every read', async (companyId) => {
    for (const prefix of ['company/trips', 'trips', 'admin/trips', 'driver/trips']) {
      for (const suffix of ['', '/101', '/101/report']) {
        await request(app.getHttpServer()).get(`/api/v1/${prefix}${suffix}`)
          .set('Authorization', `Bearer ${token('partner', companyId)}`).expect(403);
      }
    }
    expect(repository.findAll).not.toHaveBeenCalled();
    expect(repository.findByCompanyId).not.toHaveBeenCalled();
    expect(repository.findById).not.toHaveBeenCalled();
  });

  it('lists only the authenticated company trips and removes driver personal details', async () => {
    const response = await request(app.getHttpServer()).get(`${route}?company_id=6`)
      .set('Authorization', `Bearer ${token()}`).expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.map((trip: Trip) => trip.id)).toEqual([101, 102]);
    expect(repository.findByCompanyId).toHaveBeenCalledWith(5);
    expect(repository.findAll).not.toHaveBeenCalled();
    for (const trip of response.body.data) {
      expect(trip.driver_name).toBe('Test Driver');
      expect(trip.driver_phone).toBeUndefined();
      expect(trip.driver_license_number).toBeUndefined();
      expect(trip.driver_license_expiry).toBeUndefined();
      expect(trip.driver_address).toBeUndefined();
      expect(trip.driver_snapshot).toBeUndefined();
    }
  });

  it('returns an empty list for a company without trips', async () => {
    const response = await request(app.getHttpServer()).get(route)
      .set('Authorization', `Bearer ${token('partner', 8)}`).expect(200);
    expect(response.body.data).toEqual([]);
  });

  it('returns an error envelope if the list cannot be loaded', async () => {
    repository.findByCompanyId.mockRejectedValueOnce(new Error('Trip lookup unavailable'));
    const response = await request(app.getHttpServer()).get(route)
      .set('Authorization', `Bearer ${token()}`).expect(500);
    expect(response.body.success).toBe(false);
  });

  it.each(['101', 'TRP-COMPANY-101'])('loads owned trip by ID or reference %s', async (id) => {
    const response = await request(app.getHttpServer()).get(`${route}/${id}`)
      .set('Authorization', `Bearer ${token()}`).expect(200);
    expect(response.body.data).toMatchObject({
      id: 101, driver_name: 'Test Driver', pickup_location: 'Company warehouse',
      drop_location: 'Delivery depot', status: 'completed', trip_amount: 2500,
    });
    expect(JSON.stringify(response.body)).not.toContain('private');
  });

  it.each(['103', '104', '999'])('hides another company, orphaned or missing trip %s', async (id) => {
    for (const suffix of ['', '/report']) {
      await request(app.getHttpServer()).get(`${route}/${id}${suffix}`)
        .set('Authorization', `Bearer ${token()}`).expect(404);
    }
  });

  it('returns a completed report with route, duration, fare and expenses without driver contacts', async () => {
    const response = await request(app.getHttpServer()).get(`${route}/101/report`)
      .set('Authorization', `Bearer ${token()}`).expect(200);
    expect(response.body.data).toMatchObject({
      trip_id: 101, status: 'completed', is_closed: true,
      driver: { id: 7, name: 'Test Driver' },
      route: { pickup_location: 'Company warehouse', drop_location: 'Delivery depot' },
      timings: { actual_duration_minutes: 120 },
      financials: { agreed_fare: 2500, total_expenses: 100 },
      verification: { delivery_confirmed: true },
    });
    expect(JSON.stringify(response.body)).not.toContain('private');
  });

  it('does not expose a completed report for an ongoing trip', async () => {
    const response = await request(app.getHttpServer()).get(`${route}/102/report`)
      .set('Authorization', `Bearer ${token()}`).expect(200);
    expect(response.body.data).toMatchObject({ status: 'ongoing', is_closed: false, report: null });
    expect(response.body.data.financials).toBeUndefined();
  });

  it('does not register company trip mutation routes', async () => {
    await request(app.getHttpServer()).post(route)
      .set('Authorization', `Bearer ${token()}`).send({}).expect(404);
    await request(app.getHttpServer()).post(`${route}/101/start`)
      .set('Authorization', `Bearer ${token()}`).send({}).expect(404);
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.startTrip).not.toHaveBeenCalled();
  });

  it.each(['trips', 'admin/trips', 'driver/trips'])('blocks partner mutations through legacy %s routes', async (prefix) => {
    for (const suffix of ['', '/101/start', '/101/selfie', '/101/close', '/101/expenses']) {
      await request(app.getHttpServer()).post(`/api/v1/${prefix}${suffix}`)
        .set('Authorization', `Bearer ${token()}`).send({}).expect(403);
    }
    for (const suffix of ['/101/assign', '/101/cancel']) {
      await request(app.getHttpServer()).patch(`/api/v1/${prefix}${suffix}`)
        .set('Authorization', `Bearer ${token()}`).send({}).expect(403);
    }
    expect(repository.findById).not.toHaveBeenCalled();
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('preserves admin and assigned-driver reads on their existing routes', async () => {
    const admin = await request(app.getHttpServer()).get('/api/v1/admin/trips/101')
      .set('Authorization', `Bearer ${token('admin')}`).expect(200);
    expect(admin.body.data.driver_phone).toBe('private-phone');
    const driver = await request(app.getHttpServer()).get('/api/v1/driver/trips/101')
      .set('Authorization', `Bearer ${token('driver')}`).expect(200);
    expect(driver.body.data.trip_amount).toBeUndefined();
    expect(driver.body.data.closing_otp).toBeUndefined();
  });
});
