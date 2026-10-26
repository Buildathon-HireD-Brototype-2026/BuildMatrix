import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import request from 'supertest';
import { jwtConfig } from '../../config/jwt.config';
import { JwtStrategy } from '../auth/jwt.strategy';
import { HttpExceptionFilter } from '../../shared/filters/http-exception.filter';
import { TransformInterceptor } from '../../shared/interceptors/transform.interceptor';
import { CompanyInvoicesController } from './controller/company-invoices.controller';
import { InvoicesService } from './service/invoices.service';
import { InvoicesRepository } from './repository/invoices.repository';
import { Invoice } from './model/invoices.model';

jest.mock('../../shared/database/pool', () => ({ pool: { query: jest.fn() } }));

describe('COM-303 company invoice HTTP access', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const route = '/api/v1/company/invoices';

  const mockInvoice: Invoice = {
    id: 301,
    company_id: 5,
    statement_id: 201,
    invoice_number: 'INV-2026-001',
    company_name: 'FastFreight Logistics Pvt Ltd',
    customer_id: null,
    issue_date: '2026-09-04',
    due_date: '2026-09-18',
    subtotal: 19800,
    tax_amount: 850,
    discount: 0,
    total_amount: 20650,
    payment_status: 'paid',
    created_at: new Date('2026-09-04T10:00:00Z'),
    updated_at: new Date('2026-09-04T10:00:00Z'),
    items: [
      {
        id: 1,
        invoice_id: 301,
        description: 'September 2026 Freight Services',
        quantity: 1,
        unit_price: 19800,
        amount: 19800,
        created_at: new Date('2026-09-04T10:00:00Z'),
      },
      {
        id: 2,
        invoice_id: 301,
        description: 'FASTag Reimbursements',
        quantity: 1,
        unit_price: 850,
        amount: 850,
        created_at: new Date('2026-09-04T10:00:00Z'),
      },
    ],
  };

  const unpaidInvoice: Invoice = {
    ...mockInvoice,
    id: 303,
    company_id: 6,
    invoice_number: 'INV-2026-003',
    payment_status: 'unpaid',
  };

  const otherInvoice: Invoice = {
    ...mockInvoice,
    id: 302,
    company_id: 8,
    invoice_number: 'INV-2026-002',
  };

  const repository = {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByCompanyId: jest.fn(),
    findInvoicesByCompanyId: jest.fn(),
    findInvoiceById: jest.fn(),
    recordPaymentSubmission: jest.fn(),
  };

  const token = (role = 'partner', companyId: unknown = 5) =>
    jwt.sign({ sub: 20, role, company_id: companyId });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret: jwtConfig().accessSecret })],
      controllers: [CompanyInvoicesController],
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

    repository.findInvoicesByCompanyId.mockImplementation(async (companyId: number) => {
      const all = [mockInvoice, otherInvoice, unpaidInvoice];
      return structuredClone(all.filter((inv) => inv.company_id === companyId));
    });

    repository.findInvoiceById.mockImplementation(async (id: string | number) => {
      const all = [mockInvoice, otherInvoice, unpaidInvoice];
      const match = all.find((inv) => String(inv.id) === String(id) || inv.invoice_number === String(id));
      return match ? structuredClone(match) : null;
    });

    repository.recordPaymentSubmission.mockImplementation(async (invId: number, data: any) => {
      const match = [mockInvoice, unpaidInvoice, otherInvoice].find((i) => i.id === invId);
      return {
        ...(match || mockInvoice),
        id: invId,
        payment_status: 'in_progress',
        ...data,
      };
    });

    repository.findById.mockImplementation(async (stmtId: number) => {
      return {
        id: stmtId,
        month: 9,
        year: 2026,
        status: 'verified',
        total_amount: 19800,
        net_amount: 20650,
        total_trips: 4,
      };
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(['', '/301'])('requires authentication for %s', async (suffix) => {
    await request(app.getHttpServer()).get(route + suffix).expect(401);
    expect(repository.findInvoicesByCompanyId).not.toHaveBeenCalled();
    expect(repository.findInvoiceById).not.toHaveBeenCalled();
  });

  it('rejects an invalid JWT', async () => {
    await request(app.getHttpServer()).get(route).set('Authorization', 'Bearer invalid').expect(401);
  });

  it.each(['driver', 'admin', 'manager', 'unknown'])('rejects %s on the company invoices API', async (role) => {
    for (const suffix of ['', '/301']) {
      await request(app.getHttpServer())
        .get(route + suffix)
        .set('Authorization', `Bearer ${token(role)}`)
        .expect(403);
    }
  });

  it.each([null, 0, -1, '', 'invalid', 1.5])('rejects missing/invalid company %s on invoice reads', async (companyId) => {
    for (const suffix of ['', '/301']) {
      await request(app.getHttpServer())
        .get(route + suffix)
        .set('Authorization', `Bearer ${token('partner', companyId)}`)
        .expect(403);
    }
  });

  it('lists invoices for the authenticated company with amount, issue_date, due_date, and payment_status', async () => {
    const response = await request(app.getHttpServer())
      .get(route)
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe(301);
    expect(response.body.data[0].invoice_number).toBe('INV-2026-001');
    expect(response.body.data[0].statement_id).toBe(201);
    expect(response.body.data[0].total_amount).toBe(20650);
    expect(response.body.data[0].issue_date).toBe('2026-09-04');
    expect(response.body.data[0].due_date).toBe('2026-09-18');
    expect(response.body.data[0].payment_status).toBe('paid');
    expect(response.body.data[0].company.name).toBe('FastFreight Logistics Pvt Ltd');
    expect(repository.findInvoicesByCompanyId).toHaveBeenCalledWith(5);
  });

  it('returns empty list if company has no invoices', async () => {
    const response = await request(app.getHttpServer())
      .get(route)
      .set('Authorization', `Bearer ${token('partner', 99)}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
  });

  it.each(['301', 'INV-2026-001'])('retrieves invoice details by ID or reference %s', async (id) => {
    const response = await request(app.getHttpServer())
      .get(`${route}/${id}`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.id).toBe(301);
    expect(response.body.data.invoice_number).toBe('INV-2026-001');
    expect(response.body.data.statement_id).toBe(201);
    expect(response.body.data.statement).toBeDefined();
    expect(response.body.data.statement.id).toBe(201);
    expect(response.body.data.statement.month).toBe(9);
    expect(response.body.data.statement.year).toBe(2026);
    expect(response.body.data.company).toBeDefined();
    expect(response.body.data.company.name).toBe('FastFreight Logistics Pvt Ltd');
    expect(response.body.data.payment_status).toBe('paid');
    expect(response.body.data.items).toHaveLength(2);
    expect(response.body.data.items[0].description).toBe('September 2026 Freight Services');
  });

  it('hides invoices belonging to other companies', async () => {
    await request(app.getHttpServer())
      .get(`${route}/302`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });

  it('returns 404 for nonexistent invoice', async () => {
    await request(app.getHttpServer())
      .get(`${route}/9999`)
      .set('Authorization', `Bearer ${token()}`)
      .expect(404);
  });
  describe('POST /api/v1/company/invoices/:id/payment (COM-304 Submit Payment Proof)', () => {
    it('submits payment proof successfully with UTR, bank details, and receipt upload', async () => {
      const response = await request(app.getHttpServer())
        .post(`${route}/303/payment`)
        .set('Authorization', `Bearer ${token('partner', 6)}`)
        .field('utr_number', 'HDFC20261026009876')
        .field('bank_name', 'HDFC Bank')
        .field('payment_date', '2026-10-26')
        .field('payment_method', 'NEFT')
        .field('paid_amount', '20650')
        .field('payment_notes', 'Transfer done via corporate net banking')
        .attach('receipt', Buffer.from('%PDF-1.4 mock pdf receipt content'), 'transaction_receipt.pdf')
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Payment proof submitted');
      expect(response.body.data.payment_status).toBe('in_progress');
      expect(response.body.data.payment_reference).toBe('HDFC20261026009876');
      expect(response.body.data.bank_name).toBe('HDFC Bank');
      expect(response.body.data.payment_method).toBe('NEFT');
      expect(repository.recordPaymentSubmission).toHaveBeenCalledWith(
        303,
        expect.objectContaining({
          payment_reference: 'HDFC20261026009876',
          bank_name: 'HDFC Bank',
          payment_method: 'NEFT',
        }),
      );
    });

    it('rejects payment submission when invoice is already paid', async () => {
      await request(app.getHttpServer())
        .post(`${route}/301/payment`)
        .set('Authorization', `Bearer ${token()}`)
        .field('utr_number', 'HDFC20261026009876')
        .field('bank_name', 'HDFC Bank')
        .field('payment_date', '2026-10-26')
        .field('payment_method', 'NEFT')
        .expect(400);
    });

    it('denies payment submission for another company invoice', async () => {
      await request(app.getHttpServer())
        .post(`${route}/302/payment`)
        .set('Authorization', `Bearer ${token()}`)
        .field('utr_number', 'HDFC20261026009876')
        .field('bank_name', 'HDFC Bank')
        .field('payment_date', '2026-10-26')
        .field('payment_method', 'NEFT')
        .expect(404);
    });
  });
});
