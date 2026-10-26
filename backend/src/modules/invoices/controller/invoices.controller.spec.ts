import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from '../service/invoices.service';
import { MESSAGES } from '../../../shared/constants/messages';

describe('InvoicesController - ADM-305 & ADM-306 Endpoints', () => {
  let controller: InvoicesController;
  let service: jest.Mocked<InvoicesService>;

  const mockStatement = {
    id: 101,
    company_id: 1,
    company_name: 'Apex Logistics Ltd',
    month: 10,
    year: 2026,
    total_trips: 5,
    total_amount: 50000.0,
    total_expenses: 2500.0,
    net_amount: 52500.0,
    status: 'draft',
    created_by: 1,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(async () => {
    service = {
      getAllStatements: jest.fn().mockResolvedValue([mockStatement]),
      getStatementById: jest.fn().mockResolvedValue(mockStatement),
      getCompanyStatements: jest.fn().mockResolvedValue([mockStatement]),
      getStatementDetails: jest.fn().mockResolvedValue({ ...mockStatement, trips: [] }),
      getVerificationDetails: jest.fn().mockResolvedValue({
        statement: mockStatement,
        creator: { id: 1, name: 'Admin 1', email: 'admin1@hired.com' },
        current_status: 'draft',
        verifications: [],
        can_verify: true,
      }),
      consolidateStatement: jest.fn().mockResolvedValue(mockStatement),
      generateInvoice: jest.fn().mockResolvedValue(mockStatement),
      verifyInvoice: jest.fn().mockResolvedValue({
        verification: { id: 1, statement_id: 101, verified_by: 2, status: 'approved', verified_at: new Date() },
        statement: { ...mockStatement, status: 'pending_second_verification' },
      }),
      publishStatement: jest.fn().mockResolvedValue({ ...mockStatement, status: 'published' }),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InvoicesController],
      providers: [
        {
          provide: InvoicesService,
          useValue: service,
        },
      ],
    }).compile();

    controller = module.get<InvoicesController>(InvoicesController);
  });

  it('GET /admin/statements - retrieves all statements for admin', async () => {
    const res = await controller.getAllStatements({ user: { role: 'admin', id: 1 } });
    expect(res.message).toBe(MESSAGES.SUCCESS.DATA_RETRIEVED);
    expect(res.data).toHaveLength(1);
    expect(service.getAllStatements).toHaveBeenCalled();
  });

  it('GET /admin/statements - retrieves only verified statements for partner company', async () => {
    await controller.getAllStatements({ user: { role: 'partner', company_id: 1 } });
    expect(service.getCompanyStatements).toHaveBeenCalledWith(1, true);
  });

  it('GET /admin/statements/:statementId/verification - retrieves verification audit details', async () => {
    const res = await controller.getVerificationDetails('101', '', { user: { role: 'admin', id: 2 } });
    expect(service.getVerificationDetails).toHaveBeenCalledWith(101, 2);
    expect(res.data.can_verify).toBe(true);
    expect(res.data.creator.id).toBe(1);
  });

  it('POST /admin/statements/:statementId/verify - submits verification', async () => {
    const res = await controller.verifyInvoice('101', '', { user: { role: 'admin', id: 2 } }, {
      status: 'approved',
      comments: 'First review verified',
    });
    expect(service.verifyInvoice).toHaveBeenCalledWith(101, 2, {
      status: 'approved',
      comments: 'First review verified',
    });
    expect(res.message).toBe(MESSAGES.INVOICES.FIRST_VERIFICATION_COMPLETE);
  });

  it('POST /admin/statements/:statementId/verify - completes dual verification and returns generated invoice', async () => {
    service.verifyInvoice.mockResolvedValueOnce({
      verification: { id: 2, statement_id: 101, verified_by: 2, status: 'approved', verified_at: new Date() },
      statement: { ...mockStatement, status: 'verified' },
      invoice: {
        id: 501,
        company_id: 1,
        statement_id: 101,
        invoice_number: 'INV-2026-0101',
        total_amount: 52500,
        payment_status: 'unpaid',
      } as any,
    });

    const res = await controller.verifyInvoice('101', '', { user: { role: 'admin', id: 2 } }, {
      status: 'approved',
      comments: 'Second audit complete',
    });
    expect(res.message).toBe(MESSAGES.INVOICES.SECOND_VERIFICATION_COMPLETE);
    expect(res.data.statement.status).toBe('verified');
    expect(res.data.invoice).toBeDefined();
    expect(res.data.invoice.invoice_number).toBe('INV-2026-0101');
  });

  it('POST /admin/statements/:statementId/publish - publishes verified statement to partner portal', async () => {
    const res = await controller.publishStatement('101', '', { user: { role: 'admin', id: 2 } });
    expect(service.publishStatement).toHaveBeenCalledWith(101, 2);
    expect(res.success).toBe(true);
    expect(res.message).toBe('Statement published successfully to partner portal.');
    expect(res.data.status).toBe('published');
  });

  it('GET /admin/statements/:id/details - returns trip-wise statement breakdown', async () => {
    const res = await controller.getStatementDetails(101, { user: { role: 'admin', id: 1 } });
    expect(service.getStatementDetails).toHaveBeenCalledWith(101, { role: 'admin', id: 1 });
    expect(res.data.id).toBe(101);
  });
});
