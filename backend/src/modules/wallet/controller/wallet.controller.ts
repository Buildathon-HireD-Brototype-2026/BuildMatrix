import { Controller, Get, Post, Param, Query, Body, UseGuards, ParseIntPipe, Req, NotFoundException } from '@nestjs/common';
import { WalletService } from '../service/wallet.service';
import { CreditWalletDto, DebitWalletDto } from '../validation/wallet.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { WALLET_ROUTES } from '../routes/wallet.routes';

@UseGuards(JwtAuthGuard)
@Controller([WALLET_ROUTES.ROOT, WALLET_ROUTES.ADMIN_ROOT, WALLET_ROUTES.ADMIN_DRIVERS, 'driver/wallet'])
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  async getMyWallet(@Req() req: any) {
    const userIdOrDriverId = req.user?.id || req.user?.sub;
    const driverId = await this.walletService.resolveDriverId(userIdOrDriverId);
    if (!driverId) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found for this user account.',
      });
    }
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.WALLET.BALANCE_RETRIEVED,
      data,
    };
  }

  @Get('transactions')
  async getMyTransactions(@Req() req: any) {
    const userIdOrDriverId = req.user?.id || req.user?.sub;
    const driverId = await this.walletService.resolveDriverId(userIdOrDriverId);
    if (!driverId) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: 'Driver profile not found for this user account.',
      });
    }
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: data.transactions,
    };
  }

  /**
   * Endpoint: GET /api/v1/admin/wallet/drivers
   * Also alias on GET /api/v1/admin/drivers/wallets
   */
  @Get(['drivers', 'wallets'])
  async getAllDriverWallets(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const data = await this.walletService.getAllDriverWallets(status, search);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  /**
   * Endpoint: GET /api/v1/admin/drivers/:driverId/wallet
   */
  @Get(':driverId/wallet')
  async getAdminDriverWallet(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.WALLET.BALANCE_RETRIEVED,
      data: data.wallet,
    };
  }

  /**
   * Endpoint: GET /api/v1/admin/drivers/:driverId/wallet/transactions
   */
  @Get(':driverId/wallet/transactions')
  async getAdminDriverWalletTransactions(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: data.transactions,
    };
  }

  /**
   * Endpoint: GET /api/v1/admin/wallet/driver/:driverId (Legacy & Direct)
   */
  @Get(WALLET_ROUTES.DRIVER_WALLET)
  async getDriverWallet(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.WALLET.BALANCE_RETRIEVED,
      data,
    };
  }

  /**
   * Endpoint: GET /api/v1/admin/wallet/driver/:driverId/transactions
   */
  @Get('driver/:driverId/transactions')
  async getDriverWalletTransactionsDirect(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: data.transactions,
    };
  }

  @Post(WALLET_ROUTES.CREDIT)
  async creditWallet(@Body() dto: CreditWalletDto) {
    const data = await this.walletService.creditWallet(dto);
    return {
      message: MESSAGES.WALLET.CREDITED,
      data,
    };
  }

  @Post(WALLET_ROUTES.DEBIT)
  async debitWallet(@Body() dto: DebitWalletDto) {
    const data = await this.walletService.debitWallet(dto);
    return {
      message: MESSAGES.WALLET.DEBITED,
      data,
    };
  }
}
