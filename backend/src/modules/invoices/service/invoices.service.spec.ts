import { BadRequestException, NotFoundException } from '@nestjs/common';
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
      findStatementDetails: jest.fn().mockResolvedValue(mockDetails),
      findVerifications: jest.fn().mockResolvedValue([]),
      consolidateStatement: jest.fn().mockResolvedValue(mockStatement),
      createStatement: jest.fn().mockResolvedValue(mockStatement),
      addVerification: jest.fn(),
      updateStatementStatus: jest.fn(),
      createCompanyStatement: jest.fn(),
      findStatementsByCompanyId: jest.fn(),
      createInvoice: jest.fn(),
      findInvoicesByCompanyId: jest.fn(),
      findInvoiceById: jest.fn(),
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
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks company partner from accessing statement of another company', async () => {
      await expect(
        service.getStatementDetails(101, { role: 'partner', company_id: 99 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('allows company partner to access dual-verified statements of their own company', async () => {
      repository.findStatementDetails.mockResolvedValueOnce({
        ...mockDetails,
        status: 'verified',
      });

      const details = await service.getStatementDetails(101, { role: 'partner', company_id: 1 });
      expect(details.status).toBe('verified');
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
        status: 'pending_second_verification',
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
        'pending_second_verification',
      );
      expect(result.statement.status).toBe('pending_second_verification');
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
});
