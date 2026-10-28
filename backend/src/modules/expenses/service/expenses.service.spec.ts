import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ExpensesService } from './expenses.service';
import { ExpensesRepository } from '../repository/expenses.repository';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';
import { AuditService } from '../../../shared/audit/audit.service';
import { ERROR_CODES } from '../../../shared/constants/messages';

describe('ExpensesService', () => {
  let service: ExpensesService;
  let repository: jest.Mocked<ExpensesRepository>;
  let storageService: jest.Mocked<R2StorageService>;
  let auditService: jest.Mocked<AuditService>;

  const mockAdminUser = {
    id: 1,
    name: 'Admin User',
    email: 'admin@hired.com',
  };

  const mockAuditMeta = {
    ipAddress: '127.0.0.1',
    userAgent: 'Jest-Test-Agent',
  };

  const mockTripExpense = {
    id: 10,
    trip_id: 101,
    expense_type: 'toll' as const,
    amount: 250,
    description: 'Highway toll charge',
    receipt_url: 'receipts/toll_101.jpg',
    status: 'pending' as const,
    reimbursed_at: null,
    reimbursed_by: null,
    wallet_transaction_id: null,
    created_at: new Date('2026-10-28T10:00:00Z'),
    trip_number: 'TRP-101',
    driver_id: 5,
    driver_name: 'John Doe',
    driver_phone: '+919876543210',
  };

  beforeEach(async () => {
    const mockRepo = {
      findByTripId: jest.fn(),
      findById: jest.fn(),
      findAllWithDetails: jest.fn(),
      findByDriverId: jest.fn(),
      findDriverIdByUserId: jest.fn(),
      create: jest.fn(),
      reimburseAtomic: jest.fn(),
      findByCompanyId: jest.fn(),
      createCompanyExpense: jest.fn(),
    };

    const mockStorage = {
      getPresignedViewUrl: jest.fn().mockImplementation(async (key: string) => `https://r2.storage/${key}?signed=true`),
      getPresignedUploadUrl: jest.fn(),
      deleteFile: jest.fn(),
    };

    const mockAudit = {
      log: jest.fn().mockResolvedValue({ id: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExpensesService,
        { provide: ExpensesRepository, useValue: mockRepo },
        { provide: R2StorageService, useValue: mockStorage },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<ExpensesService>(ExpensesService);
    repository = module.get(ExpensesRepository);
    storageService = module.get(R2StorageService);
    auditService = module.get(AuditService);
  });

  describe('getExpensesByTrip', () => {
    it('should return trip expenses with presigned receipt URLs', async () => {
      repository.findByTripId.mockResolvedValue([mockTripExpense]);

      const result = await service.getExpensesByTrip(101);

      expect(repository.findByTripId).toHaveBeenCalledWith(101);
      expect(result).toHaveLength(1);
      expect(result[0].receipt_url).toBe('https://r2.storage/receipts/toll_101.jpg?signed=true');
    });
  });

  describe('getAllExpenses', () => {
    it('should return all expenses with presigned receipt URLs', async () => {
      repository.findAllWithDetails.mockResolvedValue([mockTripExpense]);

      const result = await service.getAllExpenses();

      expect(repository.findAllWithDetails).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].receipt_url).toContain('https://r2.storage/');
    });
  });

  describe('getExpenseById', () => {
    it('should return enriched expense if found', async () => {
      repository.findById.mockResolvedValue(mockTripExpense);

      const result = await service.getExpenseById(10);

      expect(repository.findById).toHaveBeenCalledWith(10);
      expect(result.id).toBe(10);
      expect(result.receipt_url).toContain('https://r2.storage/');
    });

    it('should throw NotFoundException if expense is not found', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(service.getExpenseById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getDriverExpenses', () => {
    it('should resolve driver ID and calculate correct summary metrics', async () => {
      repository.findDriverIdByUserId.mockResolvedValue(5);
      repository.findByDriverId.mockResolvedValue([
        { ...mockTripExpense, id: 1, amount: 250, status: 'pending' },
        { ...mockTripExpense, id: 2, amount: 500, status: 'reimbursed' },
        { ...mockTripExpense, id: 3, amount: 150, status: 'pending' },
      ]);

      const result = await service.getDriverExpenses(100);

      expect(repository.findDriverIdByUserId).toHaveBeenCalledWith(100);
      expect(repository.findByDriverId).toHaveBeenCalledWith(5);
      expect(result.items).toHaveLength(3);
      expect(result.summary).toEqual({
        total_expenses: 900,
        total_reimbursed: 500,
        total_pending: 400,
        count: 3,
      });
    });

    it('should return zeroed summary if driver ID cannot be resolved', async () => {
      repository.findDriverIdByUserId.mockResolvedValue(null);

      const result = await service.getDriverExpenses('invalid');

      expect(result.summary).toEqual({
        total_expenses: 0,
        total_reimbursed: 0,
        total_pending: 0,
        count: 0,
      });
      expect(result.items).toEqual([]);
    });
  });

  describe('reimburseExpense', () => {
    it('should successfully reimburse expense atomically and log audit event', async () => {
      const reimbursedExpense = {
        ...mockTripExpense,
        status: 'reimbursed' as const,
        reimbursed_at: new Date('2026-10-28T12:00:00Z'),
        reimbursed_by: 1,
        wallet_transaction_id: 88,
      };

      const mockTx = {
        id: 88,
        wallet_id: 12,
        amount: 250,
        transaction_type: 'credit',
      };

      repository.reimburseAtomic.mockResolvedValue({
        expense: reimbursedExpense,
        transaction: mockTx,
      });

      const result = await service.reimburseExpense(10, mockAdminUser, mockAuditMeta);

      expect(repository.reimburseAtomic).toHaveBeenCalledWith(10, mockAdminUser, mockAuditMeta);
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          action: 'EXPENSE_REIMBURSED_TO_WALLET',
          entityType: 'wallet',
          newValue: expect.objectContaining({
            status: 'reimbursed',
            amount: 250,
          }),
        }),
      );
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          action: 'EXPENSE_REIMBURSED_TO_WALLET',
          entityType: 'trip_expense',
          entityId: 10,
          previousValue: { status: 'pending' },
          newValue: expect.objectContaining({
            status: 'reimbursed',
            wallet_transaction_id: 88,
            amount: 250,
          }),
        }),
      );
      expect(result.expense.status).toBe('reimbursed');
      expect(result.transaction.id).toBe(88);
    });

    it('should propagate BadRequestException if expense was already reimbursed', async () => {
      repository.reimburseAtomic.mockRejectedValue(
        new BadRequestException({
          code: ERROR_CODES.ALREADY_REIMBURSED,
          message: 'Expense claim #10 has already been reimbursed to the driver wallet.',
        }),
      );

      await expect(
        service.reimburseExpense(10, mockAdminUser, mockAuditMeta),
      ).rejects.toThrow(BadRequestException);
    });

    it('should propagate NotFoundException if expense is not found', async () => {
      repository.reimburseAtomic.mockRejectedValue(
        new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: 'Expense claim #999 not found.',
        }),
      );

      await expect(
        service.reimburseExpense(999, mockAdminUser, mockAuditMeta),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('logExpense', () => {
    it('should create an expense claim via repository', async () => {
      const dto = {
        trip_id: 101,
        expense_type: 'fuel' as const,
        amount: 1500,
        description: 'Diesel refuel',
      };
      repository.create.mockResolvedValue({
        ...mockTripExpense,
        ...dto,
      });

      const result = await service.logExpense(dto);

      expect(repository.create).toHaveBeenCalledWith(dto);
      expect(result.amount).toBe(1500);
      expect(result.expense_type).toBe('fuel');
    });
  });
});
