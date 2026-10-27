import { Injectable, BadRequestException, Logger, Optional } from '@nestjs/common';
import { PoolClient } from 'pg';
import { WalletRepository } from '../repository/wallet.repository';
import { CreditWalletDto, DebitWalletDto, AdminCreditWalletDto, AdminDebitWalletDto, AdminAdjustWalletDto } from '../validation/wallet.dto';
import { Wallet, WalletTransaction, DriverWalletListItem } from '../model/wallet.model';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { AuditService } from '../../../shared/audit/audit.service';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly walletRepository: WalletRepository,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  async resolveDriverId(userIdOrDriverId: number | string): Promise<number | null> {
    const numericId = Number(userIdOrDriverId);
    if (!numericId || isNaN(numericId)) return null;

    // 1. Check if it's a user ID linked to a driver first (auth tokens supply users.id)
    const driverByUserId = await this.walletRepository.findDriverIdByUserId(numericId);
    if (driverByUserId) {
      return driverByUserId;
    }

    // 2. Fall back to checking if it is already a direct driver ID
    const driverCheck = await this.walletRepository.checkDriverExists(numericId);
    if (driverCheck) {
      return numericId;
    }

    return null;
  }

  async getDriverWallet(driverId: number): Promise<{ wallet: Wallet; transactions: WalletTransaction[] }> {
    const numericDriverId = Number(driverId);
    const wallet = await this.walletRepository.findByDriverId(numericDriverId);
    if (!wallet) {
      throw new BadRequestException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver wallet not found.',
      });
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

  async creditWallet(dto: CreditWalletDto, client?: PoolClient): Promise<WalletTransaction> {
    const driverId = Number(dto.driver_id);
    const amount = Number(dto.amount);
    const tripId = dto.trip_id !== undefined && dto.trip_id !== null ? Number(dto.trip_id) : undefined;

    const wallet = client
      ? await this.walletRepository.findByDriverId(driverId, client)
      : await this.walletRepository.findByDriverId(driverId);
    if (!wallet) {
      throw new BadRequestException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver wallet not found.',
      });
    }

    const transaction = client
      ? await this.walletRepository.addTransaction(
          wallet.id,
          'credit',
          amount,
          dto.description || 'Wallet credit',
          tripId,
          undefined,
          client,
        )
      : await this.walletRepository.addTransaction(
          wallet.id,
          'credit',
          amount,
          dto.description || 'Wallet credit',
          tripId,
        );
    this.logger.log(
      `[Payout Processing] Credited ₹${amount} to Driver ${driverId} wallet (Trip ID: ${tripId || 'N/A'})`,
    );
    return transaction;
  }

  /**
   * Issues an administrative manual wallet credit or debit adjustment with full governance audit logging.
   */
  async adjustWalletWithAudit(
    dto: AdminAdjustWalletDto,
    adminUser: { id: number; name?: string; email?: string },
    auditMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<WalletTransaction> {
    const driverId = Number(dto.driver_id);
    const amount = Number(dto.amount);
    const type: 'credit' | 'debit' = dto.type === 'debit' ? 'debit' : 'credit';
    const tripId = dto.trip_id !== undefined && dto.trip_id !== null ? Number(dto.trip_id) : undefined;

    const wallet = await this.walletRepository.findByDriverId(driverId);
    if (!wallet) {
      throw new BadRequestException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver wallet not found.',
      });
    }

    if (type === 'debit') {
      const currentBalance = Number(wallet.balance) || 0;
      if (currentBalance < amount) {
        this.logger.warn(
          `[Adjustment Rejected] Insufficient funds for Driver ${driverId} debit of ₹${amount} (current balance: ₹${currentBalance})`,
        );
        throw new BadRequestException({
          code: ERROR_CODES.INSUFFICIENT_WALLETS,
          message: `Insufficient wallet balance. Cannot debit ₹${amount.toFixed(2)} from current balance of ₹${currentBalance.toFixed(2)}.`,
        });
      }
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const referenceId =
      dto.reference_id?.trim() || `TXN-ADM-${dateStr}-${randomSuffix}`;

    const description = `Admin manual ${type} (${dto.category}): ${dto.reason.slice(0, 80)}`;

    const transaction = await this.walletRepository.addTransaction(
      wallet.id,
      type,
      amount,
      description,
      tripId,
      referenceId,
      undefined,
      {
        isManual: true,
        createdBy: Number(adminUser.id),
        category: dto.category,
        auditNotes: dto.reason,
        ipAddress: auditMeta?.ipAddress,
        userAgent: auditMeta?.userAgent,
      },
    );

    if (transaction && !transaction.created_by_name && adminUser.name) {
      transaction.created_by_name = adminUser.name;
    }
    if (transaction && !transaction.created_by_email && adminUser.email) {
      transaction.created_by_email = adminUser.email;
    }

    this.logger.log(
      `[Wallet Audit] Admin #${adminUser.id} (${adminUser.name || 'Admin'}) issued manual ${type} of ₹${amount} to Driver #${driverId} (Category: ${dto.category}, Ref: ${referenceId})`,
    );

    if (this.auditService) {
      await this.auditService.log({
        userId: adminUser.id ? Number(adminUser.id) : null,
        action: 'WALLET_MANUAL_ADJUSTMENT',
        entityType: 'wallet',
        entityId: Number(wallet.id),
        previousValue: {
          balance: Number(wallet.balance) || 0,
        },
        newValue: {
          balance: Number(transaction?.balance_after ?? 0),
          amount,
          type,
          category: dto.category,
        },
        metadata: {
          driver_id: driverId,
          driver_name: wallet.driver_name || null,
          reference_id: referenceId,
          reason: dto.reason,
          category: dto.category,
          trip_id: tripId || null,
          admin_name: adminUser.name || null,
          admin_email: adminUser.email || null,
        },
        ipAddress: auditMeta?.ipAddress || null,
      });
    }

    return transaction;
  }

  /**
   * Issues an administrative manual wallet credit with full governance audit logging.
   */
  async creditWalletWithAudit(
    dto: AdminCreditWalletDto,
    adminUser: { id: number; name?: string; email?: string },
    auditMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<WalletTransaction> {
    return this.adjustWalletWithAudit({ ...dto, type: 'credit' }, adminUser, auditMeta);
  }

  /**
   * Issues an administrative manual wallet debit / deduction with full governance audit logging.
   */
  async debitWalletWithAudit(
    dto: AdminDebitWalletDto,
    adminUser: { id: number; name?: string; email?: string },
    auditMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<WalletTransaction> {
    return this.adjustWalletWithAudit({ ...dto, type: 'debit' }, adminUser, auditMeta);
  }

  async creditWalletWithClient(client: PoolClient, dto: CreditWalletDto): Promise<WalletTransaction> {
    return this.creditWallet(dto, client);
  }

  async debitWallet(dto: DebitWalletDto): Promise<WalletTransaction> {
    const driverId = Number(dto.driver_id);
    const amount = Number(dto.amount);

    const wallet = await this.walletRepository.findByDriverId(driverId);
    if (!wallet) {
      throw new BadRequestException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver wallet not found.',
      });
    }

    if (Number(wallet.balance) < amount) {
      this.logger.warn(`[Payout Failure] Insufficient funds for Driver ${driverId} withdrawal of ₹${amount}`);
      throw new BadRequestException({
        code: ERROR_CODES.INSUFFICIENT_WALLETS,
        message: MESSAGES.WALLET.INSUFFICIENT_FUNDS,
      });
    }

    const transaction = await this.walletRepository.addTransaction(
      wallet.id,
      'debit',
      amount,
      dto.description || 'Wallet debit withdrawal',
    );
    this.logger.log(`[Payout Processing] Debited ₹${amount} from Driver ${driverId} wallet`);
    return transaction;
  }

  async getAllDriverWallets(status?: string, search?: string): Promise<DriverWalletListItem[]> {
    return this.walletRepository.findAllDriverWallets(status, search);
  }
}
