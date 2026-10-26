import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import request from 'supertest';
import { jwtConfig } from '../../config/jwt.config';
import { JwtStrategy } from '../auth/jwt.strategy';
import { HttpExceptionFilter } from '../../shared/filters/http-exception.filter';
import { TransformInterceptor } from '../../shared/interceptors/transform.interceptor';
import { CompanyStatementsController } from './controller/company-statements.controller';
import { InvoicesService } from './service/invoices.service';
import { InvoicesRepository } from './repository/invoices.repository';
import { MonthlyStatement } from './model/invoices.model';

jest.mock('../../shared/database/pool', () => ({ pool: { query: jest.fn() } }));

describe('COM-302 company statement HTTP access', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const route = '/api/v1/company/statements';

  const publishedStatement: MonthlyStatement = {
    id: 201,
    company_id: 5,
    company_name: 'Acme Logistics',
    month: 9,
    year: 2026,
    total_trips: 4,
    total_amount: 19800,
    total_expenses: 850,
    net_amount: 20650,
    total_driver_share: 5940,
    total_platform_share: 13860,
    status: 'published',
    created_at: new Date('2026-09-01T09:30:00Z'),
    updated_at: new Date('2026-09-03T15:45:00Z'),
  };

  const pendingStatement: MonthlyStatement = {
    id: 202,
    company_id: 5,
    company_name: 'Acme Logistics',
    month: 10,
    year: 2026,
    total_trips: 3,
    total_amount: 14500,
    total_expenses: 1200,
    net_amount: 15700,
    status: 'pending_second_verification',
    created_at: new Date('2026-10-01T10:00:00Z'),
    updated_at: new Date('2026-10-02T12:00:00Z'),
  };

  const verifiedUnpublishedStatement: MonthlyStatement = {
    id: 204,
    company_id: 5,
    company_name: 'Acme Logistics',
    month: 10,
    year: 2026,
    total_trips: 3,
    total_amount: 14500,
    total_expenses: 1200,
    net_amount: 15700,
    status: 'verified',
    created_at: new Date('2026-10-01T10:00:00Z'),
    updated_at: new Date('2026-10-02T12:00:00Z'),
  };

  const otherCompanyStatement: MonthlyStatement = {
    id: 203,
    company_id: 8,
    company_name: 'Other Corp',
    month: 9,
    year: 2026,
    total_trips: 2,
    total_amount: 8000,
    total_expenses: 300,
    net_amount: 8300,
    status: 'published',
    created_at: new Date('2026-09-01T09:30:00Z'),
    updated_at: new Date('2026-09-03T15:45:00Z'),
  };

  const mockTrips = [
    {
      id: 501,
      trip_number: 'TRP-501',
      order_number: 'ORD-501',
      trip_amount: 5000,
      statement_trip_amount: 5000,
      applied_rate: 30,
      driver_share_percent: 30,
      platform_share_percent: 70,
      driver_share_amount: 1500,
      platform_share_amount: 3500,
      status: 'completed',
      pickup_location: 'Kochi Hub',
      drop_location: 'Calicut Depot',
      vehicle_type: 'Truck',
      driver_name: 'Suresh Kumar',
      driver_phone: '9998887770',
      driver_license_number: 'KL-07-2020-001',
      expenses: [{ id: 1, type: 'toll', amount: 200 }],
    },
  ];

  const repository = {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByCompanyId: jest.fn(),
    findStatementDetails: jest.fn(),
    findVerifications: jest.fn(),
  };

  const token = (role = 'partner', companyId: unknown = 5) =>
    jwt.sign({ sub: 20, role, company_id: companyId });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret: jwtConfig().accessSecret })],
      controllers: [CompanyStatementsController],
      providers: [
        JwtStrategy,
        InvoicesService,
        { provide: InvoicesRepository, useValue: repository },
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

    repository.findByCompanyId.mockImplementation(async (companyId: number, onlyPublished?: boolean) => {
      const all = [publishedStatement, pendingStatement, verifiedUnpublishedStatement, otherCompanyStatement];
      let filtered = all.filter((s) => s.company_id === companyId);
      if (onlyPublished) {
        filtered = filtered.filter((s) => s.status === 'published');
      }
      return structuredClone(filtered);
    });

    repository.findStatementDetails.mockImplementation(async (id: number) => {
      const all = [publishedStatement, pendingStatement, verifiedUnpublishedStatement, otherCompanyStatement];
      const match = all.find((s) => s.id === id);
      if (!match) return null;
      return {
        ...structuredClone(match),
        trips: structuredClone(mockTrips),
        verifications: [],
      };
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(['', '/201', '/201/trips'])('requires authentication for %s', async (suffix) => {
    await request(app.getHttpServer()).get(route + suffix).expect(401);
    expect(repository.findByCompanyId).not.toHaveBeenCalled();
    expect(repository.findStatementDetails).not.toHaveBeenCalled();
  });

  it('rejects an invalid JWT', async () => {
    await request(app.getHttpServer()).get(route).set('Authorization', 'Bearer invalid').expect(401);
  });

  it.each(['driver', 'admin', 'manager', 'unknown'])('rejects %s on the company statements API', async (role) => {
    for (const suffix of ['', '/201', '/201/trips']) {
      await request(app.getHttpServer())
        .get(route + suffix)
        .set('Authorization', `Bearer ${token(role)}`)
        .expect(403);
    }
  });

  it.each([null, 0, -1, '', 'invalid', 1.5])('rejects missing/invalid company %s on statement reads', async (companyId) => {
    for (const suffix of ['', '/201', '/201/trips']) {
      await request(app.getHttpServer())
        .get(route + suffix)
        .set('Authorization', `Bearer ${token('partner', companyId)}`)
        .expect(403);
    }
  });

  it('lists only published statements for the authenticated company', async () => {
    const response = await request(app.getHttpServer())
      .get(route)
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe(201);
    expect(response.body.data[0].status).toBe('published');
    expect(response.body.data[0].month).toBe(9);
    expect(response.body.data[0].year).toBe(2026);
    expect(response.body.data[0].total_amount).toBe(19800);
    expect(repository.findByCompanyId).toHaveBeenCalledWith(5, true);
  });

  it('returns empty list if company has no eligible published statements', async () => {
    const response = await request(app.getHttpServer())
      .get(route)
      .set('Authorization', `Bearer ${token('partner', 99)}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
  });

  it('retrieves published statement details by ID', async () => {
    const response = await request(app.getHttpServer())
      .get(`${route}/201`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.id).toBe(201);
    expect(response.body.data.status).toBe('published');
    expect(response.body.data.net_amount).toBe(20650);
    expect(response.body.data.total_driver_share).toBe(5940);
    expect(response.body.data.total_platform_share).toBe(13860);
    expect(response.body.data.trips).toBeDefined();
    expect(response.body.data.trips[0].applied_rate).toBe(30);
    expect(response.body.data.trips[0].driver_share_amount).toBe(1500);
    expect(response.body.data.trips[0].platform_share_amount).toBe(3500);
    // Driver phone and license must be sanitized from included trips
    for (const t of response.body.data.trips) {
      expect(t.driver_phone).toBeUndefined();
      expect(t.driver_license_number).toBeUndefined();
    }
  });

  it('denies access to an unverified statement (pending verification)', async () => {
    await request(app.getHttpServer())
      .get(`${route}/202`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });

  it('denies access to a verified statement before explicit admin publication', async () => {
    await request(app.getHttpServer())
      .get(`${route}/204`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });

  it('hides statements belonging to other companies', async () => {
    await request(app.getHttpServer())
      .get(`${route}/203`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });

  it('retrieves included trips for an eligible published statement', async () => {
    const response = await request(app.getHttpServer())
      .get(`${route}/201/trips`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].trip_number).toBe('TRP-501');
    expect(response.body.data[0].driver_phone).toBeUndefined();
    expect(response.body.data[0].driver_license_number).toBeUndefined();
  });

  it('denies trips access for an unverified statement', async () => {
    await request(app.getHttpServer())
      .get(`${route}/202/trips`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });

  it('denies trips access for a pre-published verified statement', async () => {
    await request(app.getHttpServer())
      .get(`${route}/204/trips`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });
});
