import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { InvoicesRepository } from '../repository/invoices.repository';
import { MonthlyStatement, StatementVerification } from '../model/invoices.model';
import { ERROR_CODES, MESSAGES } from '../../../shared/constants/messages';

describe('InvoicesService - ADM-305 & ADM-306 Statement Management & Dual Verification', () => {
  let service: InvoicesService;
  let repository: jest.Mocked<InvoicesRepository>;

  const mockStatement: MonthlyStatement = {
    id: 101,
    company_id: 1,
    company_name: 'Apex Logistics Ltd',
    month: 10,
    year: 2026,
    total_trips: 5,
    total_amount: 50000.0,
    total_expenses: 2500.0,
    net_amount: 52500.0,
    total_driver_share: 15000.0,
    total_platform_share: 35000.0,
    status: 'draft',
    created_by: 1, // Admin 1 created the statement
    created_at: new Date('2026-10-01'),
    updated_at: new Date('2026-10-01'),
  };

  const mockDetails = {
    ...mockStatement,
    company_phone: '+91 9876543210',
    company_address: '123 Tech Park, Bangalore',
    driver_share_percent: 30.0,
    platform_share_percent: 70.0,
    total_driver_share: 15000.0,
    total_platform_share: 35000.0,
    creator: { id: 1, name: 'Admin 1', email: 'admin1@hired.com' },
    verifications: [],
    trips: [
      {
        id: 1,
        trip_number: 'TRP-1001',
        trip_amount: 10000.0,
        statement_trip_amount: 10000.0,
        applied_rate: 30.0,
        driver_share_percent: 30.0,
        platform_share_percent: 70.0,
        driver_share_amount: 3000.0,
        platform_share_amount: 7000.0,
        status: 'completed',
        order_number: 'ORD-101',
        pickup_location: 'Electronic City, Bangalore',
        drop_location: 'Whitefield, Bangalore',
        vehicle_type: 'Truck 14ft',
      },
    ],
  };

  beforeEach(() => {
    repository = {
      findAll: jest.fn().mockResolvedValue([mockStatement]),
      findById: jest.fn().mockResolvedValue(mockStatement),
      findByCompanyId: jest.fn().mockResolvedValue([mockStatement]),
      findByCompanyAndPeriod: jest.fn().mockResolvedValue(null),
      findStatementDetails: jest.fn().mockResolvedValue(mockDetails),
      findVerifications: jest.fn().mockResolvedValue([]),
      consolidateStatement: jest.fn().mockResolvedValue(mockStatement),
      createStatement: jest.fn().mockResolvedValue(mockStatement),
      addVerification: jest.fn(),
      updateStatementStatus: jest.fn(),
      publishStatement: jest.fn().mockImplementation(async (id, pubBy) => ({ ...mockStatement, status: 'published', published_by: pubBy, published_at: new Date() })),
      createCompanyStatement: jest.fn(),
      findStatementsByCompanyId: jest.fn(),
      createInvoice: jest.fn().mockImplementation(async (data, items) => ({ id: 501, ...data, items })),
      findInvoicesByCompanyId: jest.fn().mockResolvedValue([]),
      findInvoiceById: jest.fn().mockResolvedValue(null),
      findInvoiceByStatementId: jest.fn().mockResolvedValue(null),
      getStatementExpensesCount: jest.fn().mockResolvedValue(2),
      getSystemSetting: jest.fn().mockResolvedValue('14'),
    } as any;

    service = new InvoicesService(repository);
  });

  describe('ADM-305: Statements List & Details', () => {
    it('retrieves all monthly statements for admin review', async () => {
      const statements = await service.getAllStatements();
      expect(repository.findAll).toHaveBeenCalled();
      expect(statements).toHaveLength(1);
      expect(statements[0].id).toBe(101);
      expect(statements[0].company_name).toBe('Apex Logistics Ltd');
    });

    it('retrieves itemized statement details with financial breakdown', async () => {
      const details = await service.getStatementDetails(101, { role: 'admin', id: 1 });
      expect(repository.findStatementDetails).toHaveBeenCalledWith(101);
      expect(details.total_driver_share).toBe(15000.0);
      expect(details.total_platform_share).toBe(35000.0);
      expect(details.trips).toHaveLength(1);
      expect(details.trips[0].applied_rate).toBe(30.0);
      expect(details.trips[0].driver_share_amount).toBe(3000.0);
      expect(details.trips[0].platform_share_amount).toBe(7000.0);
    });

    it('throws NotFoundException when statement does not exist', async () => {
      repository.findStatementDetails.mockResolvedValueOnce(null);
      await expect(service.getStatementDetails(999, { role: 'admin' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('blocks company partner from accessing unverified statements', async () => {
      // Statement has draft status
      await expect(
        service.getStatementDetails(101, { role: 'partner', company_id: 1 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('blocks company partner from accessing statement of another company', async () => {
      await expect(
        service.getStatementDetails(101, { role: 'partner', company_id: 99 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('blocks company partner from accessing verified statement before publication', async () => {
      repository.findStatementDetails.mockResolvedValueOnce({
        ...mockDetails,
        status: 'verified',
      });

      await expect(
        service.getStatementDetails(101, { role: 'partner', company_id: 1 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('allows company partner to access published statements of their own company', async () => {
      repository.findStatementDetails.mockResolvedValueOnce({
        ...mockDetails,
        status: 'published',
      });

      const details = await service.getStatementDetails(101, { role: 'partner', company_id: 1 });
      expect(details.status).toBe('published');
      expect(details.company_id).toBe(1);
    });
  });

  describe('ADM-306: Two-Admin Verification (Creator + Second Admin)', () => {
    it('requires the statement creator (Admin 1) to perform initial verification (Step 1)', async () => {
      // Caller is Admin 2 (not creator, who is Admin 1)
      await expect(
        service.verifyInvoice(101, 2, { status: 'approved', comments: 'Premature peer verification attempt' }),
      ).rejects.toThrow(BadRequestException);

      try {
        await service.verifyInvoice(101, 2, { status: 'approved' });
      } catch (err: any) {
        expect(err.response.code).toBe(ERROR_CODES.VALIDATION_ERROR);
        expect(err.response.message).toContain('creator');
      }
    });

    it('allows statement creator (Admin 1) to approve initial verification (Step 1)', async () => {
      const mockVerification: StatementVerification = {
        id: 1,
        statement_id: 101,
        verified_by: 1,
        status: 'approved',
        comments: 'Creator initial verification sign-off',
        verified_at: new Date(),
      };
      repository.addVerification.mockResolvedValueOnce(mockVerification);
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'pending_verification',
      });

      const result = await service.verifyInvoice(101, 1, {
        status: 'approved',
        comments: 'Creator initial verification sign-off',
      });

      expect(repository.addVerification).toHaveBeenCalledWith(
        101,
        1,
        'approved',
        'Creator initial verification sign-off',
      );
      expect(repository.updateStatementStatus).toHaveBeenCalledWith(
        101,
        'pending_verification',
      );
      expect(result.statement.status).toBe('pending_verification');
    });

    it('strictly forbids the statement creator from performing second verification', async () => {
      // Step 1 already verified by Admin 1 (Creator)
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);

      // Admin 1 attempts second verification
      await expect(
        service.verifyInvoice(101, 1, { status: 'approved', comments: 'Self second attempt' }),
      ).rejects.toThrow(BadRequestException);

      try {
        repository.findVerifications.mockResolvedValueOnce([
          {
            id: 1,
            statement_id: 101,
            verified_by: 1,
            status: 'approved',
            verified_at: new Date(),
          },
        ]);
        await service.verifyInvoice(101, 1, { status: 'approved' });
      } catch (err: any) {
        expect(err.response.code).toBe(ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED);
      }
    });

    it('allows a second distinct administrator (Admin 2) to complete dual verification', async () => {
      // Step 1 verified by Admin 1 (Creator)
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);

      const secondVerification: StatementVerification = {
        id: 2,
        statement_id: 101,
        verified_by: 2,
        status: 'approved',
        comments: 'Second admin independent audit completed',
        verified_at: new Date(),
      };
      repository.addVerification.mockResolvedValueOnce(secondVerification);
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
      });

      const result = await service.verifyInvoice(101, 2, {
        status: 'approved',
        comments: 'Second admin independent audit completed',
      });

      expect(repository.updateStatementStatus).toHaveBeenCalledWith(101, 'verified');
      expect(result.statement.status).toBe('verified');
    });

    it('provides accurate verification status and restriction reasons in getVerificationDetails', async () => {
      // 1. In Step 1: Creator Admin 1 is eligible
      const creatorAudit = await service.getVerificationDetails(101, 1);
      expect(creatorAudit.is_creator).toBe(true);
      expect(creatorAudit.can_verify).toBe(true);
      expect(creatorAudit.current_step).toBe('creator_signoff');

      // 2. In Step 1: Non-creator Admin 2 is not eligible yet
      const nonCreatorAudit = await service.getVerificationDetails(101, 2);
      expect(nonCreatorAudit.is_creator).toBe(false);
      expect(nonCreatorAudit.can_verify).toBe(false);
      expect(nonCreatorAudit.restriction_reason).toContain('Creator');

      // 3. In Step 2: Step 1 is done by Creator Admin 1
      repository.findVerifications.mockResolvedValue([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);
      const secondAdminAudit = await service.getVerificationDetails(101, 2);
      expect(secondAdminAudit.current_step).toBe('second_admin_verification');
      expect(secondAdminAudit.can_verify).toBe(true);

      // 4. In Step 2: Creator Admin 1 cannot verify again
      const creatorInStep2Audit = await service.getVerificationDetails(101, 1);
      expect(creatorInStep2Audit.can_verify).toBe(false);
      expect(creatorInStep2Audit.restriction_reason).toContain('Creator');
    });

    it('enforces mandatory rejection comments (minimum 5 characters)', async () => {
      // Step 1 verified by Admin 1
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);

      // Rejection with no comments
      await expect(
        service.verifyInvoice(101, 2, { status: 'rejected', comments: '' }),
      ).rejects.toThrow(BadRequestException);

      // Rejection with comments < 5 characters
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);
      await expect(
        service.verifyInvoice(101, 2, { status: 'rejected', comments: 'bad' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('dispatches rejection email to creator and resets status to draft on valid rejection', async () => {
      const mockMailService = {
        sendStatementRejectionEmail: jest.fn().mockResolvedValue(true),
      };
      const serviceWithMail = new InvoicesService(repository, mockMailService as any);

      // Step 1 approved by Admin 1
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);

      const rejectionRecord: StatementVerification = {
        id: 2,
        statement_id: 101,
        verified_by: 2,
        status: 'rejected',
        comments: 'Incorrect route tariff on TRP-1001',
        verified_at: new Date(),
      };
      repository.addVerification.mockResolvedValueOnce(rejectionRecord);
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'draft',
      });

      const result = await serviceWithMail.verifyInvoice(101, 2, {
        status: 'rejected',
        comments: 'Incorrect route tariff on TRP-1001',
      });

      expect(repository.updateStatementStatus).toHaveBeenCalledWith(101, 'draft');
      expect(mockMailService.sendStatementRejectionEmail).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          statementId: 101,
          rejectionReason: 'Incorrect route tariff on TRP-1001',
        }),
      );
      expect(result.statement.status).toBe('draft');
    });

    it('identifies rejected_revision step and returns rejection details', async () => {
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date('2026-10-01'),
        },
        {
          id: 2,
          statement_id: 101,
          verified_by: 2,
          status: 'rejected',
          comments: 'Disputed freight charges on order #101',
          verified_at: new Date('2026-10-02'),
          verifier_name: 'Admin 2 Reviewer',
        },
      ]);

      const audit = await service.getVerificationDetails(101, 1);
      expect(audit.is_rejected).toBe(true);
      expect(audit.current_step).toBe('rejected_revision');
      expect(audit.rejection_details?.comments).toBe('Disputed freight charges on order #101');
      expect(audit.can_verify).toBe(false); // cannot verify directly while in rejected state; must re-generate
      expect(audit.restriction_reason).toContain('rejected');
    });
  });

  describe('Feature #50: Automatic Invoice Generation after Statement Verification', () => {
    it('automatically generates an invoice when statement completes dual-admin verification (step 2 approved)', async () => {
      // Step 1 was approved by Admin 1
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);
      repository.addVerification.mockResolvedValueOnce({
        id: 2,
        statement_id: 101,
        verified_by: 2,
        status: 'approved',
        comments: 'Second admin verified',
        verified_at: new Date(),
      });
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
      });
      repository.findById
        .mockResolvedValueOnce({
          ...mockStatement,
          status: 'pending_verification',
        })
        .mockResolvedValueOnce({
          ...mockStatement,
          status: 'verified',
        });

      const result = await service.verifyInvoice(101, 2, {
        status: 'approved',
        comments: 'Second admin verified',
      });

      expect(repository.updateStatementStatus).toHaveBeenCalledWith(101, 'verified');
      expect(repository.createInvoice).toHaveBeenCalledTimes(1);

      const [invoicePayload, lineItems] = (repository.createInvoice as jest.Mock).mock.calls[0];
      expect(invoicePayload.company_id).toBe(1);
      expect(invoicePayload.statement_id).toBe(101);
      expect(invoicePayload.invoice_number).toMatch(/^INV-2026-[A-Z0-9]{6}/);
      expect(invoicePayload.subtotal).toBe(50000.0);
      expect(invoicePayload.tax_amount).toBe(2500.0);
      expect(invoicePayload.total_amount).toBe(52500.0);
      expect(invoicePayload.payment_status).toBe('unpaid');
      expect(invoicePayload.issue_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(invoicePayload.due_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(invoicePayload.due_date).getTime()).toBeGreaterThanOrEqual(
        new Date(invoicePayload.issue_date).getTime(),
      );

      // Verify itemized line items
      expect(lineItems).toHaveLength(2);
      expect(lineItems[0].description).toContain('Freight Dispatch Services');
      expect(lineItems[0].quantity).toBe(5);
      expect(lineItems[0].unit_price).toBe(10000.0);
      expect(lineItems[0].amount).toBe(50000.0);
      expect(lineItems[1].description).toContain('Route Expenses');
      expect(lineItems[1].quantity).toBe(2);
      expect(lineItems[1].amount).toBe(2500.0);

      // Check returned result contains generated invoice
      expect(result.invoice).toBeDefined();
      expect(result.invoice?.invoice_number).toBe(invoicePayload.invoice_number);
    });

    it('does not generate an invoice during step 1 (creator sign-off only)', async () => {
      repository.findVerifications.mockResolvedValueOnce([]);
      repository.addVerification.mockResolvedValueOnce({
        id: 1,
        statement_id: 101,
        verified_by: 1,
        status: 'approved',
        comments: 'Creator approval',
        verified_at: new Date(),
      });
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'pending_verification',
      });

      const result = await service.verifyInvoice(101, 1, {
        status: 'approved',
        comments: 'Creator approval',
      });

      expect(repository.updateStatementStatus).toHaveBeenCalledWith(101, 'pending_verification');
      expect(repository.createInvoice).not.toHaveBeenCalled();
      expect(result.invoice).toBeUndefined();
    });

    it('does not generate an invoice when statement is rejected', async () => {
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 1,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);
      repository.addVerification.mockResolvedValueOnce({
        id: 2,
        statement_id: 101,
        verified_by: 2,
        status: 'rejected',
        comments: 'Disputed fare calculation',
        verified_at: new Date(),
      });
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'draft',
      });

      const result = await service.verifyInvoice(101, 2, {
        status: 'rejected',
        comments: 'Disputed fare calculation',
      });

      expect(repository.updateStatementStatus).toHaveBeenCalledWith(101, 'draft');
      expect(repository.createInvoice).not.toHaveBeenCalled();
      expect(result.invoice).toBeUndefined();
    });

    it('prevents duplicate invoice generation if an invoice already exists for statement (idempotent)', async () => {
      const existingInvoice = {
        id: 999,
        company_id: 1,
        statement_id: 101,
        invoice_number: 'INV-2026-0101',
        total_amount: 52500.0,
        payment_status: 'unpaid' as const,
        issue_date: '2026-10-01',
        due_date: '2026-10-15',
        subtotal: 50000.0,
        tax_amount: 2500.0,
        discount: 0,
        created_at: new Date(),
        updated_at: new Date(),
      };
      repository.findInvoiceByStatementId.mockResolvedValue(existingInvoice);

      const generated = await service.autoGenerateInvoiceForStatement(101);

      expect(repository.findInvoiceByStatementId).toHaveBeenCalledWith(101);
      expect(repository.createInvoice).not.toHaveBeenCalled();
      expect(generated?.id).toBe(999);
      expect(generated?.invoice_number).toBe('INV-2026-0101');
    });

    it('handles database unique constraint violation code 23505 gracefully', async () => {
      repository.findInvoiceByStatementId
        .mockResolvedValueOnce(null) // first check: not found yet
        .mockResolvedValueOnce({ id: 888, invoice_number: 'INV-2026-0101' } as any); // after conflict: found!

      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
      });

      const conflictErr = Object.assign(new Error('duplicate key value violates unique constraint'), {
        code: '23505',
      });
      repository.createInvoice.mockRejectedValueOnce(conflictErr);

      const invoice = await service.autoGenerateInvoiceForStatement(101);
      expect(invoice?.id).toBe(888);
    });

    it('follows configured billing due days from system_settings', async () => {
      repository.getSystemSetting.mockResolvedValueOnce('30'); // Net 30 days
      const days = await service.getConfiguredBillingDueDays();
      expect(days).toBe(30);

      // Falls back to 14 days when setting is absent
      repository.getSystemSetting.mockResolvedValueOnce(null);
      const fallbackDays = await service.getConfiguredBillingDueDays();
      expect(fallbackDays).toBe(14);
    });

    it('getCompanyInvoice and getCompanyInvoices attach associated company and statement details', async () => {
      const mockInv = {
        id: 701,
        company_id: 1,
        statement_id: 101,
        invoice_number: 'INV-2026-0101',
        company_name: 'Apex Logistics Ltd',
        company_email: 'finance@apex.com',
        company_phone: '+91 9876543210',
        company_address: '123 Tech Park',
        total_amount: 52500.0,
        issue_date: '2026-10-01',
        due_date: '2026-10-15',
        subtotal: 50000.0,
        tax_amount: 2500.0,
        discount: 0,
        payment_status: 'unpaid' as const,
        created_at: new Date(),
        updated_at: new Date(),
      };

      repository.findInvoicesByCompanyId.mockResolvedValueOnce([mockInv]);
      const list = await service.getCompanyInvoices(1);
      expect(list).toHaveLength(1);
      expect(list[0].company?.name).toBe('Apex Logistics Ltd');
      expect(list[0].company?.email).toBe('finance@apex.com');

      repository.findInvoiceById.mockResolvedValueOnce(mockInv);
      repository.findById.mockResolvedValueOnce(mockStatement);
      const detail = await service.getCompanyInvoice(701, 1);
      expect(detail.id).toBe(701);
      expect(detail.statement?.id).toBe(101);
      expect(detail.statement?.month).toBe(10);
      expect(detail.company?.name).toBe('Apex Logistics Ltd');
    });
  });

  describe('Issue #69: Explicit Statement Publication & Partner Isolation', () => {
    it('successfully publishes a verified statement and transitions status to published', async () => {
      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
      });

      const published = await service.publishStatement(101, 1);
      expect(repository.publishStatement).toHaveBeenCalledWith(101, 1);

      expect(published.status).toBe('published');
    });

    it('rejects publishing a statement in draft status with 400 Bad Request', async () => {
      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'draft',
      });

      await expect(service.publishStatement(101, 2)).rejects.toThrow(BadRequestException);
    });

    it('rejects publishing a statement in pending_verification status with 400 Bad Request', async () => {
      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'pending_verification',
      });

      await expect(service.publishStatement(101, 2)).rejects.toThrow(BadRequestException);
    });

    it('rejects publishing an already published statement with 400 Bad Request', async () => {
      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'published',
      });

      await expect(service.publishStatement(101, 2)).rejects.toThrow(BadRequestException);
    });

    it('dispatches partner publication notification email with complete metrics when mailService is provided', async () => {
      const mockMailService = {
        sendStatementPublishedEmail: jest.fn().mockResolvedValue(true),
      };
      const serviceWithMail = new InvoicesService(repository, mockMailService as any);

      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
        company_email: 'finance@apexlogistics.com',
        company_contact_name: 'John Doe',
      });

      await serviceWithMail.publishStatement(101, 1);
      expect(mockMailService.sendStatementPublishedEmail).toHaveBeenCalledWith(
        'finance@apexlogistics.com',
        expect.objectContaining({
          statementId: 101,
          statementNumber: '#STM-0101',
          companyName: 'Apex Logistics Ltd',
          contactName: 'John Doe',
          month: 10,
          year: 2026,
          totalTrips: 5,
          totalFreightAmount: 50000.0,
          totalExpenses: 2500.0,
          netPayableAmount: 52500.0,
          portalUrl: expect.stringContaining('/billing/statements/101'),
        }),
      );
    });

    it('gracefully handles email failure without blocking database publication', async () => {
      const mockMailService = {
        sendStatementPublishedEmail: jest.fn().mockRejectedValue(new Error('SMTP service down')),
      };
      const serviceWithMail = new InvoicesService(repository, mockMailService as any);

      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
        company_email: 'finance@apexlogistics.com',
      });

      const published = await serviceWithMail.publishStatement(101, 1);
      expect(published.status).toBe('published');
      expect(mockMailService.sendStatementPublishedEmail).toHaveBeenCalledTimes(1);
    });

    it('rejects publishing if the administrator is not the statement creator (403 Forbidden)', async () => {
      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
        created_by: 1,
      });

      await expect(service.publishStatement(101, 2)).rejects.toThrow(ForbiddenException);

      repository.findById.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
        created_by: 1,
      });

      try {
        await service.publishStatement(101, 2);
      } catch (err: any) {
        expect(err.message).toBe('Only the statement creator (Author) is authorized to publish verified statements to the client portal.');
      }
    });

    it('rejects statement re-consolidation for verified, published, or pending verification periods (400 Bad Request)', async () => {
      const lockedStatuses: MonthlyStatement['status'][] = ['pending_second_verification', 'verified', 'published', 'sent'];

      for (const status of lockedStatuses) {
        repository.findByCompanyAndPeriod.mockResolvedValueOnce({
          ...mockStatement,
          status,
        });

        await expect(service.consolidateStatement(1, 10, 2026, 1)).rejects.toThrow(BadRequestException);
      }
    });

    it('allows statement re-consolidation for draft periods (revision state)', async () => {
      repository.findByCompanyAndPeriod.mockResolvedValueOnce({
        ...mockStatement,
        status: 'draft',
      });

      const res = await service.consolidateStatement(1, 10, 2026, 1);
      expect(repository.consolidateStatement).toHaveBeenCalledWith(1, 10, 2026, 1);
      expect(res.id).toBe(101);
    });

    it('blocks company partner from accessing verified (pre-published) statement via getCompanyStatement', async () => {
      repository.findStatementDetails.mockResolvedValueOnce({
        ...mockDetails,
        status: 'verified',
      });

      await expect(service.getCompanyStatement(101, 1)).rejects.toThrow(NotFoundException);
    });

    it('blocks company partner from accessing draft statement via getCompanyStatement', async () => {
      repository.findStatementDetails.mockResolvedValueOnce({
        ...mockDetails,
        status: 'draft',
      });

      await expect(service.getCompanyStatement(101, 1)).rejects.toThrow(NotFoundException);
    });

    it('allows company partner to access statement once published via getCompanyStatement', async () => {
      repository.findStatementDetails.mockResolvedValueOnce({
        ...mockDetails,
        status: 'published',
      });

      const res = await service.getCompanyStatement(101, 1);
      expect(res.id).toBe(101);
      expect(res.status).toBe('published');
    });

    it('queries only published statements for company list', async () => {
      await service.getCompanyStatements(1, true);
      expect(repository.findByCompanyId).toHaveBeenCalledWith(1, true);
    });
  });
  describe('InvoicesService - COM-304 Payment Proof Submission', () => {
    const mockInvoice: any = {
      id: 501,
      company_id: 1,
      invoice_number: 'INV-2026-0501',
      total_amount: 52500,
      payment_status: 'unpaid',
      company_name: 'Apex Logistics Ltd',
    };

    it('records payment submission and sets status to in_progress', async () => {
      repository.findInvoiceById = jest.fn().mockResolvedValue(mockInvoice);
      repository.recordPaymentSubmission = jest.fn().mockResolvedValue({
        ...mockInvoice,
        payment_status: 'in_progress',
        payment_reference: 'UTR12345678',
        payment_method: 'NEFT',
        bank_name: 'State Bank of India',
        payment_date: '2026-10-26',
        paid_amount: 52500,
      });

      const res = await service.recordPaymentSubmission(501, 1, {
        utr_number: 'UTR12345678',
        payment_method: 'NEFT',
        bank_name: 'State Bank of India',
        payment_date: '2026-10-26',
        paid_amount: 52500,
      });

      expect(res.payment_status).toBe('in_progress');
      expect(res.payment_reference).toBe('UTR12345678');
      expect(repository.recordPaymentSubmission).toHaveBeenCalledWith(501, expect.objectContaining({
        payment_reference: 'UTR12345678',
        payment_method: 'NEFT',
      }));
    });

    it('throws BadRequestException if invoice is already paid', async () => {
      repository.findInvoiceById = jest.fn().mockResolvedValue({
        ...mockInvoice,
        payment_status: 'paid',
      });

      await expect(
        service.recordPaymentSubmission(501, 1, {
          utr_number: 'UTR12345678',
          payment_method: 'NEFT',
          bank_name: 'State Bank of India',
          payment_date: '2026-10-26',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException if invoice belongs to another company', async () => {
      repository.findInvoiceById = jest.fn().mockResolvedValue({
        ...mockInvoice,
        company_id: 2,
      });

      await expect(
        service.recordPaymentSubmission(501, 1, {
          utr_number: 'UTR12345678',
          payment_method: 'NEFT',
          bank_name: 'State Bank of India',
          payment_date: '2026-10-26',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
