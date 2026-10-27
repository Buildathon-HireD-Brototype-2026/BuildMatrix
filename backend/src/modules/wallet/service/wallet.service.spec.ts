import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { WalletRepository } from '../repository/wallet.repository';

describe('WalletService', () => {
  let service: WalletService;
  let mockWalletRepository: Partial<WalletRepository>;

  const mockWallet = {
    id: 4,
    driver_id: 4,
    balance: 1500,
    currency: 'INR',
    status: 'active' as const,
    created_at: new Date(),
    updated_at: new Date(),
    driver_name: 'Sidharth T',
    driver_phone: '8848096746',
    license_number: 'KSGG35727VSGHEV',
  };

  const mockTransactions = [
    {
      id: 1,
      wallet_id: 4,
      trip_id: 2,
      trip_number: 'TRP-185C19',
      transaction_type: 'credit' as const,
      amount: 1500,
      balance_after: 1500,
      reference_id: null,
      description: 'Trip earnings for #TRP-185C19 (30% driver share)',
      created_at: new Date(),
    },
    {
      id: 2,
      wallet_id: 4,
      trip_id: null,
      trip_number: null,
      transaction_type: 'debit' as const,
      amount: 300,
      balance_after: 1200,
      reference_id: 'WD-001',
      description: 'Driver withdrawal payout',
      created_at: new Date(),
    },
  ];

  beforeEach(async () => {
    mockWalletRepository = {
      findDriverIdByUserId: jest.fn().mockImplementation(async (userId: number) => {
        if (userId === 4) return 1; // User 4 is Driver 1
        if (userId === 10 || userId === 14) return 4; // User 10/14 is Driver 4
        return null;
      }),
      checkDriverExists: jest.fn().mockImplementation(async (driverId: number) => {
        return driverId === 1 || driverId === 4 || driverId === 11;
      }),
      findByDriverId: jest.fn().mockImplementation(async (driverId: number) => {
        return {
          id: driverId === 1 ? 101 : 4,
          driver_id: driverId,
          company_id: null,
          balance: driverId === 1 ? 1000.0 : 1500.0,
          currency: 'INR',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date(),
          driver_name: 'Sidharth T',
          driver_phone: '8848096746',
          license_number: 'KSGG35727VSGHEV',
        };
      }),
      findTransactions: jest.fn().mockImplementation(async (walletId: number) => {
        if (walletId === 101) {
          return [
            {
              id: 1,
              wallet_id: 101,
              trip_id: 4,
              trip_number: 'TRP-8Z966K',
              transaction_type: 'credit' as const,
              amount: 900.0,
              balance_after: 1000.0,
              reference_id: null,
              description: 'Trip payout for #TRIP-4',
              created_at: new Date(),
            },
          ];
        }
        return [...mockTransactions];
      }),
      addTransaction: jest.fn().mockImplementation(async (walletId, type, amount, desc, tripId, refId) => ({
        id: 3,
        wallet_id: walletId,
        trip_id: tripId || null,
        transaction_type: type,
        amount,
        balance_after: type === 'credit' ? 1500 + amount : 1500 - amount,
        reference_id: refId || null,
        description: desc,
        created_at: new Date(),
      })),
      findAllDriverWallets: jest.fn().mockResolvedValue([
        {
          id: 4,
          driver_id: 4,
          user_id: 1,
          name: 'Sidharth T',
          phone: '8848096746',
          email: 'sidhartht900@gmail.com',
          license_number: 'KSGG35727VSGHEV',
          status: 'active',
          wallet_id: 4,
          balance: 1500,
          currency: 'INR',
          total_credits: 1500,
          total_debits: 300,
          transactions_count: 2,
        },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WalletService,
        { provide: WalletRepository, useValue: mockWalletRepository },
      ],
    }).compile();

    service = module.get<WalletService>(WalletService);
  });

  describe('resolveDriverId', () => {
    it('should prioritize user_id lookup over driver_id lookup', async () => {
      // User ID 4 belongs to Driver 1, but Driver 4 also exists.
      // Prioritizing user_id must correctly return Driver 1, NOT Driver 4!
      const resolved = await service.resolveDriverId(4);
      expect(resolved).toBe(1);
      expect(mockWalletRepository.findDriverIdByUserId).toHaveBeenCalledWith(4);
    });

    it('should resolve direct driver_id if numericId does not match any user_id', async () => {
      // Driver ID 11 is not a user_id
      const resolved = await service.resolveDriverId(11);
      expect(resolved).toBe(11);
      expect(mockWalletRepository.checkDriverExists).toHaveBeenCalledWith(11);
    });

    it('should return null for invalid or unassociated IDs', async () => {
      const resolved = await service.resolveDriverId(999);
      expect(resolved).toBeNull();
    });
  });

  describe('getDriverWallet', () => {
    it('returns wallet summary with computed total credits, total debits, and transaction ledger', async () => {
      const result = await service.getDriverWallet(4);

      expect(result).toBeDefined();
      expect(result.wallet.id).toBe(4);
      expect(result.wallet.driver_id).toBe(4);
      expect(result.wallet.driver_name).toBe('Sidharth T');
      expect(result.wallet.total_credits).toBe(1500);
      expect(result.wallet.total_debits).toBe(300);
      expect(result.wallet.transactions_count).toBe(2);
      expect(result.transactions).toHaveLength(2);
      expect(result.transactions[0].transaction_type).toBe('credit');
      expect(result.transactions[1].transaction_type).toBe('debit');
    });

    it('retrieves wallet and transactions for resolved driver with numeric casting', async () => {
      const result = await service.getDriverWallet(1);
      expect(result.wallet.id).toBe(101);
      expect(result.transactions.length).toBe(1);
      expect(result.transactions[0].amount).toBe(900.0);
    });
  });

  describe('getAllDriverWallets', () => {
    it('returns aggregated driver wallet directory with balance and transaction totals', async () => {
      const result = await service.getAllDriverWallets('active', 'Sidharth');

      expect(result).toHaveLength(1);
      expect(result[0].driver_id).toBe(4);
      expect(result[0].name).toBe('Sidharth T');
      expect(result[0].balance).toBe(1500);
      expect(result[0].total_credits).toBe(1500);
      expect(result[0].total_debits).toBe(300);
      expect(mockWalletRepository.findAllDriverWallets).toHaveBeenCalledWith('active', 'Sidharth');
    });
  });

  describe('creditWallet', () => {
    it('should properly credit wallet with numeric casting', async () => {
      const tx = await service.creditWallet({
        driver_id: '1' as any,
        amount: '500' as any,
        trip_id: '4' as any,
        description: 'Trip payout for #TRIP-4',
      });

      expect(mockWalletRepository.findByDriverId).toHaveBeenCalledWith(1);
      expect(mockWalletRepository.addTransaction).toHaveBeenCalledWith(
        101,
        'credit',
        500,
        'Trip payout for #TRIP-4',
        4,
      );
      expect(tx.amount).toBe(500);
    });
  });

  describe('creditWalletWithAudit', () => {
    it('should successfully issue manual credit with full audit logging and admin attribution', async () => {
      const adminUser = { id: 99, name: 'Operations Lead', email: 'lead@hired.com' };
      const auditMeta = { ipAddress: '192.168.1.50', userAgent: 'Mozilla/5.0 AdminConsole' };

      const tx = await service.creditWalletWithAudit(
        {
          driver_id: 4,
          amount: 750,
          category: 'Toll / Fuel Reimbursement',
          reason: 'Reimbursing driver for expressway toll charges approved by lead',
          reference_id: 'TXN-ADM-20261027-101',
        },
        adminUser,
        auditMeta,
      );

      expect(mockWalletRepository.findByDriverId).toHaveBeenCalledWith(4);
      expect(mockWalletRepository.addTransaction).toHaveBeenCalledWith(
        4,
        'credit',
        750,
        expect.stringContaining('Toll / Fuel Reimbursement'),
        undefined,
        'TXN-ADM-20261027-101',
        undefined,
        expect.objectContaining({
          isManual: true,
          createdBy: 99,
          category: 'Toll / Fuel Reimbursement',
          auditNotes: 'Reimbursing driver for expressway toll charges approved by lead',
          ipAddress: '192.168.1.50',
          userAgent: 'Mozilla/5.0 AdminConsole',
        }),
      );
      expect(tx.amount).toBe(750);
      expect(tx.created_by_name).toBe('Operations Lead');
      expect(tx.created_by_email).toBe('lead@hired.com');
    });

    it('should throw BadRequestException if target driver wallet does not exist', async () => {
      mockWalletRepository.findByDriverId = jest.fn().mockResolvedValue(null);

      await expect(
        service.creditWalletWithAudit(
          {
            driver_id: 9999,
            amount: 500,
            category: 'Bonus',
            reason: 'Performance incentive bonus',
          },
          { id: 1, name: 'Admin', email: 'admin@hired.com' },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('debitWalletWithAudit', () => {
    it('should successfully issue manual debit with full audit logging and admin attribution', async () => {
      mockWalletRepository.findByDriverId = jest.fn().mockResolvedValue({
        ...mockWallet,
        balance: 1500,
      });

      const adminUser = { id: 99, name: 'Finance Admin', email: 'finance@hired.com' };
      const auditMeta = { ipAddress: '192.168.1.55', userAgent: 'Mozilla/5.0 FinanceConsole' };

      const tx = await service.debitWalletWithAudit(
        {
          driver_id: 4,
          amount: 300,
          category: 'Penalty / Disciplinary Fine',
          reason: 'Excessive trip cancellation without advance notice',
          reference_id: 'TXN-ADM-DEBIT-001',
        },
        adminUser,
        auditMeta,
      );

      expect(mockWalletRepository.findByDriverId).toHaveBeenCalledWith(4);
      expect(mockWalletRepository.addTransaction).toHaveBeenCalledWith(
        4,
        'debit',
        300,
        expect.stringContaining('Penalty / Disciplinary Fine'),
        undefined,
        'TXN-ADM-DEBIT-001',
        undefined,
        expect.objectContaining({
          isManual: true,
          createdBy: 99,
          category: 'Penalty / Disciplinary Fine',
          auditNotes: 'Excessive trip cancellation without advance notice',
          ipAddress: '192.168.1.55',
          userAgent: 'Mozilla/5.0 FinanceConsole',
        }),
      );
      expect(tx.amount).toBe(300);
      expect(tx.created_by_name).toBe('Finance Admin');
      expect(tx.created_by_email).toBe('finance@hired.com');
    });

    it('should reject manual debit if target driver wallet balance is insufficient', async () => {
      mockWalletRepository.findByDriverId = jest.fn().mockResolvedValue({
        ...mockWallet,
        balance: 200,
      });

      await expect(
        service.debitWalletWithAudit(
          {
            driver_id: 4,
            amount: 500,
            category: 'Advance Fuel Recovery',
            reason: 'Recovery of advance fuel allowance',
          },
          { id: 1, name: 'Admin', email: 'admin@hired.com' },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('debitWallet', () => {
    it('should throw BadRequestException if balance is insufficient', async () => {
      mockWalletRepository.findByDriverId = jest.fn().mockResolvedValue({
        ...mockWallet,
        balance: 100,
      });

      await expect(
        service.debitWallet({
          driver_id: 4,
          amount: 500,
          description: 'Excessive withdrawal',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully debit wallet when balance is sufficient', async () => {
      const tx = await service.debitWallet({
        driver_id: 4,
        amount: 200,
      });

      expect(mockWalletRepository.addTransaction).toHaveBeenCalledWith(
        4,
        'debit',
        200,
        'Wallet debit withdrawal',
      );
      expect(tx.amount).toBe(200);
    });
  });
});
