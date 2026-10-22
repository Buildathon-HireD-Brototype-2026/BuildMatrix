import { Test, TestingModule } from '@nestjs/testing';
import { WalletService } from './wallet.service';
import { WalletRepository } from '../repository/wallet.repository';
import { BadRequestException } from '@nestjs/common';

describe('WalletService (ADM-304 / BE-004)', () => {
  let service: WalletService;
  let mockWalletRepo: Partial<WalletRepository>;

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
    mockWalletRepo = {
      findByDriverId: jest.fn().mockResolvedValue({ ...mockWallet }),
      findTransactions: jest.fn().mockResolvedValue([...mockTransactions]),
      addTransaction: jest.fn().mockImplementation(async (_walletId, type, amount, desc, tripId, refId) => ({
        id: 3,
        wallet_id: 4,
        trip_id: tripId || null,
        transaction_type: type,
        amount,
        balance_after: type === 'credit' ? 1500 + amount : 1500 - amount,
        reference_id: refId || null,
        description: desc,
        created_at: new Date(),
      })),
      checkDriverExists: jest.fn().mockResolvedValue(true),
      findDriverIdByUserId: jest.fn().mockResolvedValue(4),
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
        { provide: WalletRepository, useValue: mockWalletRepo },
      ],
    }).compile();

    service = module.get<WalletService>(WalletService);
  });

  describe('getDriverWallet (ADM-304 Driver Wallet Overview & History)', () => {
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

    it('resolves driver ID correctly from user account or direct driver ID', async () => {
      const directId = await service.resolveDriverId(4);
      expect(directId).toBe(4);

      (mockWalletRepo.checkDriverExists as jest.Mock).mockResolvedValueOnce(false);
      const fromUserId = await service.resolveDriverId(10);
      expect(fromUserId).toBe(4);
    });

    it('returns aggregated driver wallet directory with balance and transaction totals', async () => {
      const result = await service.getAllDriverWallets('active', 'Sidharth');

      expect(result).toHaveLength(1);
      expect(result[0].driver_id).toBe(4);
      expect(result[0].name).toBe('Sidharth T');
      expect(result[0].balance).toBe(1500);
      expect(result[0].total_credits).toBe(1500);
      expect(result[0].total_debits).toBe(300);
      expect(mockWalletRepo.findAllDriverWallets).toHaveBeenCalledWith('active', 'Sidharth');
    });
  });

  describe('creditWallet & debitWallet', () => {
    it('credits wallet and records credit transaction', async () => {
      const tx = await service.creditWallet({
        driver_id: 4,
        amount: 500,
        trip_id: 10,
        description: 'Bonus trip incentive',
      });

      expect(tx).toBeDefined();
      expect(tx.transaction_type).toBe('credit');
      expect(tx.amount).toBe(500);
      expect(mockWalletRepo.addTransaction).toHaveBeenCalledWith(
        4,
        'credit',
        500,
        'Bonus trip incentive',
        10,
      );
    });

    it('throws BadRequestException if debit exceeds current wallet balance', async () => {
      mockWalletRepo.findByDriverId = jest.fn().mockResolvedValue({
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
  });
});
