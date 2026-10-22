import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { WalletRepository } from '../repository/wallet.repository';
import { CreditWalletDto, DebitWalletDto } from '../validation/wallet.dto';
import { Wallet, WalletTransaction, DriverWalletListItem } from '../model/wallet.model';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(private readonly walletRepository: WalletRepository) {}

  async resolveDriverId(userIdOrDriverId: number | string): Promise<number | null> {
    const numericId = Number(userIdOrDriverId);
    if (!numericId) return null;

    // Check if it's already a driver ID
    const driverCheck = await this.walletRepository.checkDriverExists(numericId);
    if (driverCheck) {
      return numericId;
    }

    // Check if it's a user ID linked to a driver
    const driverByUserId = await this.walletRepository.findDriverIdByUserId(numericId);
    if (driverByUserId) {
      return driverByUserId;
    }

    return null;
  }

  async getDriverWallet(driverId: number): Promise<{ wallet: Wallet; transactions: WalletTransaction[] }> {
    const wallet = await this.walletRepository.findByDriverId(driverId);
    if (!wallet) {
      throw new BadRequestException('Wallet could not be loaded or initialized for driver.');
    }
    const transactions = await this.walletRepository.findTransactions(wallet.id);

    const totalCredits = transactions
      .filter((t) => t.transaction_type === 'credit')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const totalDebits = transactions
      .filter((t) => t.transaction_type === 'debit')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    wallet.total_credits = Math.round(totalCredits * 100) / 100;
    wallet.total_debits = Math.round(totalDebits * 100) / 100;
    wallet.transactions_count = transactions.length;

    return { wallet, transactions };
  }

  async creditWallet(dto: CreditWalletDto): Promise<WalletTransaction> {
    const wallet = await this.walletRepository.findByDriverId(dto.driver_id);
    const transaction = await this.walletRepository.addTransaction(
      wallet.id,
      'credit',
      dto.amount,
      dto.description || 'Wallet credit',
      dto.trip_id,
    );
    this.logger.log(
      `[Payout Processing] Credited ₹${dto.amount} to Driver ${dto.driver_id} wallet (Trip ID: ${dto.trip_id || 'N/A'})`,
    );
    return transaction;
  }

  async debitWallet(dto: DebitWalletDto): Promise<WalletTransaction> {
    const wallet = await this.walletRepository.findByDriverId(dto.driver_id);
    if (wallet.balance < dto.amount) {
      this.logger.warn(`[Payout Failure] Insufficient funds for Driver ${dto.driver_id} withdrawal of ₹${dto.amount}`);
      throw new BadRequestException({
        code: ERROR_CODES.INSUFFICIENT_WALLETS,
        message: MESSAGES.WALLET.INSUFFICIENT_FUNDS,
      });
    }

    const transaction = await this.walletRepository.addTransaction(
      wallet.id,
      'debit',
      dto.amount,
      dto.description || 'Wallet debit withdrawal',
    );
    this.logger.log(`[Payout Processing] Debited ₹${dto.amount} from Driver ${dto.driver_id} wallet`);
    return transaction;
  }

  async getAllDriverWallets(status?: string, search?: string): Promise<DriverWalletListItem[]> {
    return this.walletRepository.findAllDriverWallets(status, search);
  }
}
