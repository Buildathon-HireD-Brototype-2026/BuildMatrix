import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { WalletRepository } from '../repository/wallet.repository';

describe('WalletService', () => {
  let service: WalletService;
  let mockWalletRepository: Partial<WalletRepository>;

  beforeEach(async () => {
    mockWalletRepository = {
      findDriverIdByUserId: jest.fn().mockImplementation(async (userId: number) => {
        if (userId === 4) return 1; // User 4 is Driver 1
        if (userId === 14) return 4; // User 14 is Driver 4
        return null;
      }),
      checkDriverExists: jest.fn().mockImplementation(async (driverId: number) => {
        return driverId === 1 || driverId === 4 || driverId === 11;
      }),
      findByDriverId: jest.fn().mockImplementation(async (driverId: number) => {
        return {
          id: driverId === 1 ? 101 : 104,
          driver_id: driverId,
          company_id: null,
          balance: 1000.0,
          currency: 'INR',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date(),
        };
      }),
      findTransactions: jest.fn().mockResolvedValue([
        {
          id: 1,
          wallet_id: 101,
          trip_id: 4,
          transaction_type: 'credit',
          amount: 900.0,
          balance_after: 1000.0,
          description: 'Trip payout for #TRIP-4',
          created_at: new Date(),
        },
      ]),
      addTransaction: jest.fn().mockImplementation(async (walletId, type, amount, desc, tripId) => {
        return {
          id: 2,
          wallet_id: walletId,
          trip_id: tripId || null,
          transaction_type: type,
          amount,
          balance_after: type === 'credit' ? 1000 + amount : 1000 - amount,
          description: desc,
          created_at: new Date(),
        };
      }),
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
    it('should retrieve wallet and transactions for resolved driver', async () => {
      const result = await service.getDriverWallet(1);
      expect(result.wallet.id).toBe(101);
      expect(result.transactions.length).toBe(1);
      expect(result.transactions[0].amount).toBe(900.0);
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

  describe('debitWallet', () => {
    it('should throw BadRequestException if balance is insufficient', async () => {
      await expect(
        service.debitWallet({
          driver_id: 1,
          amount: 5000,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully debit wallet when balance is sufficient', async () => {
      const tx = await service.debitWallet({
        driver_id: 1,
        amount: 200,
      });

      expect(mockWalletRepository.addTransaction).toHaveBeenCalledWith(
        101,
        'debit',
        200,
        'Wallet debit withdrawal',
      );
      expect(tx.amount).toBe(200);
    });
  });
});
