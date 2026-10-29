import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import request from 'supertest';
import { CompanyAuthController } from '../auth/controller/auth.controller';
import { AuthService } from '../auth/service/auth.service';
import { AuthRepository } from '../auth/repository/auth.repository';
import { JwtStrategy } from '../auth/jwt.strategy';
import { CompaniesService } from '../companies/service/companies.service';
import { CompaniesRepository } from '../companies/repository/companies.repository';
import { ReportsService } from '../reports/service/reports.service';
import { OtpsService } from '../otps/service/otps.service';
import { TripsRepository } from '../trips/repository/trips.repository';
import { MailService } from '../../shared/mail/mail.service';
import { SettingsService } from '../settings/service/settings.service';
import { PasswordUtil } from '../../shared/utils/password.util';
import { HttpExceptionFilter } from '../../shared/filters/http-exception.filter';
import { TransformInterceptor } from '../../shared/interceptors/transform.interceptor';
import { jwtConfig } from '../../config/jwt.config';
import { CompanyOrdersController } from './controller/company-orders.controller';
import { OrdersService } from './service/orders.service';
import { OrdersRepository } from './repository/orders.repository';
import { Order } from './model/orders.model';

// This suite exercises HTTP, DTOs, login, JWTs, guards and services without
// connecting to a database or sending email. Unexpected SQL fails immediately.
jest.mock('../../shared/database/pool', () => ({
  pool: {
    query: jest.fn(() => {
      throw new Error('Database access is not permitted in this integration suite');
    }),
  },
}));

describe('Company portal order creation (COM-201 / COM-202)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let partnerToken: string;
  let orders: Order[];
  let companyStatus: string;

  const payload = {
    pickup_location: 'Kochi Airport Terminal 2',
    drop_location: 'Infopark Phase 1, Kakkanad',
    requested_date: '2026-10-15',
    requested_time: '10:30',
    vehicle_type: 'sedan',
    passenger_count: 2,
    contact_person: 'Booking Contact',
    contact_phone: '+91 9876543210',
    receiver_phone: '+91 9876543211',
    notes: 'Call at the pickup gate.',
  };

  const ordersRepository = {
    create: jest.fn(async (data: Partial<Order>) => {
      const order = {
        ...data,
        id: orders.length + 1,
        status: 'received',
        created_at: new Date(),
        updated_at: new Date(),
      } as Order;
      orders.unshift(order);
      return order;
    }),
    findByCompanyIdPaginated: jest.fn(async (companyId: number) => {
      const companyOrders = orders.filter((order) => order.company_id === companyId);
      return {
        orders: companyOrders,
        total: companyOrders.length,
        page: 1,
        limit: 20,
        totalPages: companyOrders.length ? 1 : 0,
      };
    }),
  };

  beforeAll(async () => {
    const passwordHash = await PasswordUtil.hash('CompanyOrderTest123!');
    const module = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' }), JwtModule.register({})],
      // Register auth first so a legacy POST /company/orders cannot shadow
      // the company DTO or silently restore a body-controlled company_id.
      controllers: [CompanyAuthController, CompanyOrdersController],
      providers: [
        AuthService,
        JwtStrategy,
        OrdersService,
        {
          provide: AuthRepository,
          useValue: {
            findByEmail: jest.fn(async (email: string) => email === 'partner@example.test' ? {
              id: 7,
              company_id: 42,
              name: 'Company Partner',
              email,
              password_hash: passwordHash,
              role: 'partner',
              status: 'active',
            } : null),
            createRefreshToken: jest.fn().mockResolvedValue({ id: 1 }),
            findCompanyStatusByCompanyId: jest.fn(async (_companyId: number) => companyStatus),
          },
        },
        { provide: OrdersRepository, useValue: ordersRepository },
        {
          provide: CompaniesRepository,
          useValue: {
            findById: jest.fn(async (id: number) => ({ id, status: companyStatus })),
          },
        },
        { provide: TripsRepository, useValue: {} },
        { provide: CompaniesService, useValue: {} },
        { provide: ReportsService, useValue: {} },
        { provide: OtpsService, useValue: {} },
        { provide: MailService, useValue: {} },
        {
          provide: SettingsService,
          useValue: {
            getCompanyAuthSettings: jest.fn().mockResolvedValue({
              otpVerificationEnabled: true,
              demoOtp: '123456',
            }),
          },
        },
      ],
    }).compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }));
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();
    jwtService = module.get(JwtService);

    const login = await request(app.getHttpServer())
      .post('/api/v1/company/login')
      .send({ email: 'partner@example.test', password: 'CompanyOrderTest123!' })
      .expect(200);
    expect(login.body.data.user).toMatchObject({ role: 'partner', company_id: 42 });
    partnerToken = login.body.data.accessToken;
  });

  beforeEach(() => {
    orders = [];
    companyStatus = 'verified';
    jest.clearAllMocks();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  const createOrder = (data: unknown = payload, token: string = partnerToken) =>
    request(app.getHttpServer())
      .post('/api/v1/company/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(data as any);

  const tokenFor = (role: string, companyId?: number) => jwtService.sign(
    { sub: 8, role, company_id: companyId },
    { secret: jwtConfig().accessSecret },
  );

  it('creates with the real company login JWT and returns the order in My Orders', async () => {
    const created = await createOrder().expect(201);
    expect(created.body).toMatchObject({
      success: true,
      data: { ...payload, id: 1, company_id: 42, status: 'received', source: 'portal' },
    });
    const list = await request(app.getHttpServer())
      .get('/api/v1/company/orders')
      .set('Authorization', `Bearer ${partnerToken}`)
      .expect(200);
    expect(list.body.data).toMatchObject({
      orders: [{ id: created.body.data.id, company_id: 42, ...payload }],
      total: 1,
      page: 1,
    });
    expect(ordersRepository.findByCompanyIdPaginated).toHaveBeenCalledWith(42, expect.any(Object));
  });

  it('allows the existing active verification status', async () => {
    companyStatus = 'active';
    await createOrder().expect(201);
  });

  it('accepts scheduled_at without the separate date and time fields', async () => {
    const { requested_date, requested_time, ...details } = payload;
    const result = await createOrder({ ...details, scheduled_at: '2026-10-15T10:30:00Z' }).expect(201);
    expect(result.body.data).toMatchObject({
      scheduled_at: '2026-10-15T10:30:00Z',
      requested_date: '2026-10-15',
      requested_time: '10:30:00',
    });
  });

  it('rejects company_id injection instead of switching the order owner', async () => {
    const result = await createOrder({ ...payload, company_id: 99 }).expect(400);
    expect(result.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(result.body.error.message).toContain('company_id');
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it('returns useful field validation messages without creating an order', async () => {
    const result = await createOrder({ ...payload, pickup_location: '', drop_location: '', passenger_count: 0 }).expect(400);
    expect(result.body.error.code).toBe('VALIDATION_ERROR');
    expect(result.body.error.message).toContain('Pickup address is required');
    expect(result.body.error.message).toContain('Drop/delivery address is required');
    expect(result.body.error.message).toContain('passenger_count');
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it('rejects missing schedule information', async () => {
    const { requested_date, requested_time, ...details } = payload;
    const result = await createOrder(details).expect(400);
    expect(result.body.error.message).toContain('requested_date');
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it('enforces the company note length limit', async () => {
    const result = await createOrder({ ...payload, notes: 'a'.repeat(1001) }).expect(400);
    expect(result.body.error.message).toContain('notes');
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it('preserves the verification requirement', async () => {
    companyStatus = 'under_review';
    const result = await createOrder().expect(400);
    expect(result.body.error).toMatchObject({ code: 'COMPANY_NOT_VERIFIED' });
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it.each(['post', 'get'] as const)('rejects unauthenticated %s requests', async (method) => {
    await request(app.getHttpServer())[method]('/api/v1/company/orders').expect(401);
    expect(ordersRepository.create).not.toHaveBeenCalled();
    expect(ordersRepository.findByCompanyIdPaginated).not.toHaveBeenCalled();
  });

  it.each(['driver', 'admin'])('rejects a %s JWT even with a company ID', async (role) => {
    const token = tokenFor(role, 42);
    await createOrder(payload, token).expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/company/orders')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it('rejects partner accounts without a linked company', async () => {
    await createOrder(payload, tokenFor('partner')).expect(403);
    expect(ordersRepository.create).not.toHaveBeenCalled();
  });

  it('scopes My Orders to the company in the JWT', async () => {
    const first = await createOrder().expect(201);
    await createOrder(payload, tokenFor('partner', 99)).expect(201);
    const list = await request(app.getHttpServer())
      .get('/api/v1/company/orders')
      .set('Authorization', `Bearer ${partnerToken}`)
      .expect(200);
    expect(list.body.data.total).toBe(1);
    expect(list.body.data.orders).toEqual([first.body.data]);
  });
});
