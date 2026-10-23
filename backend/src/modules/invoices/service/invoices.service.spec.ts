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

  describe('ADM-306: Two-Admin Verification Guard & Creator Restriction', () => {
    it('strictly forbids the statement creator from verifying their own statement', async () => {
      // mockStatement.created_by is 1, caller is Admin 1
      await expect(
        service.verifyInvoice(101, 1, { status: 'approved', comments: 'Self verification attempt' }),
      ).rejects.toThrow(BadRequestException);

      try {
        await service.verifyInvoice(101, 1, { status: 'approved' });
      } catch (err: any) {
        expect(err.response.code).toBe(ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED);
        expect(err.response.message).toContain('creator');
      }
    });

    it('allows a different administrator to perform the first verification', async () => {
      // Caller is Admin 2 (created_by is 1)
      const mockVerification: StatementVerification = {
        id: 1,
        statement_id: 101,
        verified_by: 2,
        status: 'approved',
        comments: 'First admin review approved by Admin 2',
        verified_at: new Date(),
      };
      repository.addVerification.mockResolvedValueOnce(mockVerification);
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'pending_second_verification',
      });

      const result = await service.verifyInvoice(101, 2, {
        status: 'approved',
        comments: 'First admin review approved by Admin 2',
      });

      expect(repository.addVerification).toHaveBeenCalledWith(
        101,
        2,
        'approved',
        'First admin review approved by Admin 2',
      );
      expect(repository.updateStatementStatus).toHaveBeenCalledWith(
        101,
        'pending_second_verification',
      );
      expect(result.statement.status).toBe('pending_second_verification');
    });

    it('strictly forbids the same administrator from performing second verification', async () => {
      // Statement already verified by Admin 2
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 2,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);

      // Admin 2 attempts second verification
      await expect(
        service.verifyInvoice(101, 2, { status: 'approved', comments: 'Second attempt' }),
      ).rejects.toThrow(BadRequestException);

      try {
        repository.findVerifications.mockResolvedValueOnce([
          {
            id: 1,
            statement_id: 101,
            verified_by: 2,
            status: 'approved',
            verified_at: new Date(),
          },
        ]);
        await service.verifyInvoice(101, 2, { status: 'approved' });
      } catch (err: any) {
        expect(err.response.code).toBe(ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED);
        expect(err.response.message).toBe(MESSAGES.INVOICES.SAME_ADMIN_VERIFICATION_DENIED);
      }
    });

    it('allows a second distinct administrator (Admin 3) to complete dual verification', async () => {
      // Statement has 1 verification by Admin 2
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 2,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);

      const secondVerification: StatementVerification = {
        id: 2,
        statement_id: 101,
        verified_by: 3,
        status: 'approved',
        comments: 'Second admin sign-off verified',
        verified_at: new Date(),
      };
      repository.addVerification.mockResolvedValueOnce(secondVerification);
      repository.updateStatementStatus.mockResolvedValueOnce({
        ...mockStatement,
        status: 'verified',
      });

      const result = await service.verifyInvoice(101, 3, {
        status: 'approved',
        comments: 'Second admin sign-off verified',
      });

      expect(repository.updateStatementStatus).toHaveBeenCalledWith(101, 'verified');
      expect(result.statement.status).toBe('verified');
    });

    it('provides accurate verification status and restriction reasons in getVerificationDetails', async () => {
      // 1. For creator Admin 1
      const creatorAudit = await service.getVerificationDetails(101, 1);
      expect(creatorAudit.is_creator).toBe(true);
      expect(creatorAudit.can_verify).toBe(false);
      expect(creatorAudit.restriction_reason).toContain('creator');

      // 2. For non-creator Admin 2 (before verifying)
      const eligibleAudit = await service.getVerificationDetails(101, 2);
      expect(eligibleAudit.is_creator).toBe(false);
      expect(eligibleAudit.has_verified).toBe(false);
      expect(eligibleAudit.can_verify).toBe(true);

      // 3. For Admin 2 after first verification
      repository.findVerifications.mockResolvedValueOnce([
        {
          id: 1,
          statement_id: 101,
          verified_by: 2,
          status: 'approved',
          verified_at: new Date(),
        },
      ]);
      const prevVerifierAudit = await service.getVerificationDetails(101, 2);
      expect(prevVerifierAudit.has_verified).toBe(true);
      expect(prevVerifierAudit.can_verify).toBe(false);
      expect(prevVerifierAudit.restriction_reason).toContain('already verified');
    });
  });
});
