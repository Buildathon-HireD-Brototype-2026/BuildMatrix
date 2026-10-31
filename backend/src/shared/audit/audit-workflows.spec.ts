import { Test, TestingModule } from '@nestjs/testing';
import { CompaniesService } from '../../modules/companies/service/companies.service';
import { CompaniesRepository } from '../../modules/companies/repository/companies.repository';
import { TripsService } from '../../modules/trips/service/trips.service';
import { TripsRepository } from '../../modules/trips/repository/trips.repository';
import { InvoicesService } from '../../modules/invoices/service/invoices.service';
import { InvoicesRepository } from '../../modules/invoices/repository/invoices.repository';
import { OtpsService } from '../../modules/otps/service/otps.service';
import { StorageService } from '../storage/storage.service';
import { AuditService } from './audit.service';

describe('PRD Section 7 & Technical Guidelines Section 18: Audit Logging across 4 Core Workflows', () => {
  jest.setTimeout(30000);
  let auditService: {
    log: jest.Mock;
    getLogs: jest.Mock;
    getLogsForEntity: jest.Mock;
  };

  let companiesService: CompaniesService;
  let mockCompaniesRepo: any;

  let tripsService: TripsService;
  let mockTripsRepo: any;

  let invoicesService: InvoicesService;
  let mockInvoicesRepo: any;

  beforeEach(async () => {
    jest.clearAllMocks();

    auditService = {
      log: jest.fn().mockResolvedValue({ id: 1 }),
      getLogs: jest.fn().mockResolvedValue([]),
      getLogsForEntity: jest.fn().mockResolvedValue([]),
    };

    mockCompaniesRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 1,
        name: 'Apex Logistics Ltd',
        driver_share_percent: '30.00',
        platform_share_percent: '70.00',
        company_share_percent: '70.00',
        status: 'active',
      }),
      updateSplit: jest.fn().mockImplementation((id: number, driverShare: number, platformShare: number) =>
        Promise.resolve({
          id,
          name: 'Apex Logistics Ltd',
          driver_share_percent: driverShare,
          platform_share_percent: platformShare,
          company_share_percent: platformShare,
          status: 'active',
        }),
      ),
      updateCompany: jest.fn().mockImplementation((id: number, data: any) =>
        Promise.resolve({
          id,
          name: 'Apex Logistics Ltd',
          driver_share_percent: data.driver_share_percent ?? 30,
          platform_share_percent: data.platform_share_percent ?? 70,
          company_share_percent: data.company_share_percent ?? 70,
          status: 'active',
        }),
      ),
      findByEmail: jest.fn().mockResolvedValue(null),
    };

    mockTripsRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 101,
        trip_number: 'TRP-101',
        driver_id: null,
        trip_amount: '3500.00',
        status: 'assigned',
      }),
      assignDriver: jest.fn().mockImplementation((id: number, driverId: number, notes?: string) =>
        Promise.resolve({
          id,
          trip_number: 'TRP-101',
          driver_id: driverId,
          status: 'assigned',
          notes,
        }),
      ),
      updateTripAmount: jest.fn().mockImplementation((id: number, amount: number, notes?: string) =>
        Promise.resolve({
          id,
          trip_number: 'TRP-101',
          trip_amount: amount,
          status: 'assigned',
          notes,
        }),
      ),
    };

    mockInvoicesRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 50,
        statement_number: 'STM-2026-B74D45',
        company_id: 1,
        company_name: 'Apex Logistics Ltd',
        status: 'draft',
        created_by: 1,
        creator_name: 'Admin Verifier 1',
        month: 10,
        year: 2026,
        net_amount: 10500,
      }),
      findVerifications: jest.fn().mockResolvedValue([]),
      addVerification: jest.fn().mockResolvedValue({
        id: 1,
        statement_id: 50,
        verified_by: 1,
        verifier_name: 'Admin Verifier 1',
        status: 'approved',
      }),
      updateStatementStatus: jest.fn().mockImplementation((id: number, status: string) =>
        Promise.resolve({
          id,
          statement_number: 'STM-2026-B74D45',
          company_id: 1,
          status,
        }),
      ),
      findInvoiceForStatement: jest.fn().mockResolvedValue(null),
      createInvoice: jest.fn().mockResolvedValue({
        id: 501,
        invoice_number: 'INV-2026-001',
      }),
      getSystemSetting: jest.fn().mockResolvedValue('14'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompaniesService,
        TripsService,
        InvoicesService,
        {
          provide: CompaniesRepository,
          useValue: mockCompaniesRepo,
        },
        {
          provide: TripsRepository,
          useValue: mockTripsRepo,
        },
        {
          provide: InvoicesRepository,
          useValue: mockInvoicesRepo,
        },
        {
          provide: OtpsService,
          useValue: { generateClosingOtp: jest.fn() },
        },
        {
          provide: StorageService,
          useValue: { upload: jest.fn(), delete: jest.fn() },
        },
        {
          provide: AuditService,
          useValue: auditService,
        },
      ],
    }).compile();

    companiesService = module.get<CompaniesService>(CompaniesService);
    tripsService = module.get<TripsService>(TripsService);
    invoicesService = module.get<InvoicesService>(InvoicesService);
  });

  describe('1. Company Payout Split Changes', () => {
    it('audits company payout split changes with previous vs new percentages and admin ID', async () => {
      const result = await companiesService.updateSplit(
        1,
        { driver_share_percent: 35, platform_share_percent: 65 },
        5, // adminUserId
      );

      expect(result.driver_share_percent).toBe(35);
      expect(result.platform_share_percent).toBe(65);

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 5,
        action: 'COMPANY_SPLIT_UPDATED',
        entityType: 'company',
        entityId: 1,
        previousValue: {
          driver_share_percent: 30,
          platform_share_percent: 70,
        },
        newValue: {
          driver_share_percent: 35,
          platform_share_percent: 65,
        },
        metadata: {
          company_name: 'Apex Logistics Ltd',
        },
      });
    });

    it('audits split changes made through general updateCompany method', async () => {
      await companiesService.updateCompany(
        1,
        { driver_share_percent: 40, platform_share_percent: 60 },
        5,
      );

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 5,
        action: 'COMPANY_SPLIT_UPDATED',
        entityType: 'company',
        entityId: 1,
        previousValue: {
          driver_share_percent: 30,
          platform_share_percent: 70,
        },
        newValue: {
          driver_share_percent: 40,
          platform_share_percent: 60,
        },
        metadata: {
          company_name: 'Apex Logistics Ltd',
        },
      });
    });
  });

  describe('2. Trip Amount Changes', () => {
    it('audits trip amount update with previous fare, new fare, admin user ID, and notes', async () => {
      const result = await tripsService.updateTripAmount(
        101,
        { trip_amount: 4200, notes: 'Heavy freight surcharge added' },
        { id: 2, role: 'admin' },
      );

      expect(result.trip_amount).toBe(4200);

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 2,
        action: 'TRIP_AMOUNT_UPDATED',
        entityType: 'trip',
        entityId: 101,
        previousValue: {
          trip_amount: 3500,
        },
        newValue: {
          trip_amount: 4200,
        },
        metadata: {
          trip_number: 'TRP-101',
          notes: 'Heavy freight surcharge added',
        },
      });
    });
  });

  describe('3. Driver Assignment & Reassignment', () => {
    it('audits initial driver assignment with previous null driver and new driver ID', async () => {
      const result = await tripsService.assignDriver(
        101,
        { driver_id: 7, notes: 'Assigned initial driver' },
        { id: 3, role: 'dispatcher' },
      );

      expect(result.driver_id).toBe(7);

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 3,
        action: 'DRIVER_ASSIGNED',
        entityType: 'trip',
        entityId: 101,
        previousValue: {
          driver_id: null,
        },
        newValue: {
          driver_id: 7,
        },
        metadata: {
          trip_number: 'TRP-101',
          reassignment_reason: null,
          notes: 'Assigned initial driver',
          trip_status: 'assigned',
        },
      });
    });

    it('audits driver reassignment capturing previous driver ID and new driver ID', async () => {
      mockTripsRepo.findById.mockResolvedValueOnce({
        id: 101,
        trip_number: 'TRP-101',
        driver_id: 7,
        trip_amount: '3500.00',
        status: 'assigned',
      });

      const result = await tripsService.assignDriver(
        101,
        { driver_id: 12, reassignment_reason: 'Vehicle breakdown replacement' },
        { id: 1, role: 'admin' },
      );

      expect(result.driver_id).toBe(12);

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 1,
        action: 'DRIVER_REASSIGNED',
        entityType: 'trip',
        entityId: 101,
        previousValue: {
          driver_id: 7,
        },
        newValue: {
          driver_id: 12,
        },
        metadata: {
          trip_number: 'TRP-101',
          reassignment_reason: 'Vehicle breakdown replacement',
          notes: null,
          trip_status: 'assigned',
        },
      });
    });
  });

  describe('4. Dual-Admin Invoice / Statement Verification', () => {
    it('audits statement initial verification (Step 1 - Creator Approval)', async () => {
      const res = await invoicesService.verifyInvoice(50, 1, {
        status: 'approved',
        comments: 'Verified against trip telematics',
      });

      expect(res.statement.status).toBe('pending_verification');

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 1,
        action: 'STATEMENT_VERIFIED',
        entityType: 'statement',
        entityId: 50,
        previousValue: {
          status: 'draft',
        },
        newValue: {
          status: 'pending_verification',
          decision: 'approved',
        },
        metadata: {
          statement_number: 'STM-2026-B74D45',
          company_id: 1,
          company_name: 'Apex Logistics Ltd',
          comments: 'Verified against trip telematics',
          step: 1,
        },
      });
    });

    it('audits statement rejection capturing verifier decision and comments', async () => {
      mockInvoicesRepo.findVerifications.mockResolvedValueOnce([
        { id: 1, statement_id: 50, verified_by: 1, status: 'approved' },
      ]);
      mockInvoicesRepo.findById.mockResolvedValueOnce({
        id: 50,
        statement_number: 'STM-2026-B74D45',
        company_id: 1,
        company_name: 'Apex Logistics Ltd',
        status: 'pending_verification',
        created_by: 1,
      });

      const res = await invoicesService.verifyInvoice(50, 2, {
        status: 'rejected',
        comments: 'Disputed tolls on order #101',
      });

      expect(res.statement.status).toBe('draft');

      expect(auditService.log).toHaveBeenCalledWith({
        userId: 2,
        action: 'STATEMENT_REJECTED',
        entityType: 'statement',
        entityId: 50,
        previousValue: {
          status: 'pending_verification',
        },
        newValue: {
          status: 'draft',
          decision: 'rejected',
        },
        metadata: {
          statement_number: 'STM-2026-B74D45',
          company_id: 1,
          company_name: 'Apex Logistics Ltd',
          comments: 'Disputed tolls on order #101',
          step: 2,
        },
      });
    });
  });
});
