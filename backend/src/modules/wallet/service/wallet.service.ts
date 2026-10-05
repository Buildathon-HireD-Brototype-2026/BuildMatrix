import { Injectable, BadRequestException } from '@nestjs/common';
import { WalletRepository } from '../repository/wallet.repository';
import { CreditWalletDto, DebitWalletDto } from '../validation/wallet.dto';
import { Wallet, WalletTransaction } from '../model/wallet.model';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class WalletService {
  constructor(private readonly walletRepository: WalletRepository) {}

  async getDriverWallet(driverId: number): Promise<{ wallet: Wallet; transactions: WalletTransaction[] }> {
    const wallet = await this.walletRepository.findByDriverId(driverId);
    const transactions = await this.walletRepository.findTransactions(wallet.id);
    return { wallet, transactions };
  }

  async creditWallet(dto: CreditWalletDto): Promise<WalletTransaction> {
    const wallet = await this.walletRepository.findByDriverId(dto.driver_id);
    return this.walletRepository.addTransaction(
      wallet.id,
      'credit',
      dto.amount,
      dto.description || 'Wallet credit',
      dto.trip_id,
    );
  }

  async debitWallet(dto: DebitWalletDto): Promise<WalletTransaction> {
    const wallet = await this.walletRepository.findByDriverId(dto.driver_id);
    if (wallet.balance < dto.amount) {
      throw new BadRequestException({
        code: ERROR_CODES.INSUFFICIENT_WALLETS,
        message: MESSAGES.WALLET.INSUFFICIENT_FUNDS,
      });
    }

    return this.walletRepository.addTransaction(
      wallet.id,
      'debit',
      dto.amount,
      dto.description || 'Wallet debit withdrawal',
    );
  }
}
