import { Controller, Get, Post, Param, Query, Body, UseGuards, ParseIntPipe, Req, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiBody } from '@nestjs/swagger';
import { WalletService } from '../service/wallet.service';
import { CreditWalletDto, DebitWalletDto, AdminCreditWalletDto, AdminDebitWalletDto, AdminAdjustWalletDto } from '../validation/wallet.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { WALLET_ROUTES } from '../routes/wallet.routes';

@ApiTags('Wallet')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([WALLET_ROUTES.ROOT, WALLET_ROUTES.ADMIN_ROOT, WALLET_ROUTES.ADMIN_DRIVERS, 'driver/wallet'])
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @Roles('driver', 'admin')
  @ApiOperation({ summary: 'Get current authenticated driver wallet balance' })
  @ApiResponse({ status: 200, description: 'Wallet balance retrieved successfully' })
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

  @Get(WALLET_ROUTES.TRANSACTIONS)
  @Roles('driver', 'admin')
  @ApiOperation({ summary: 'Get current authenticated driver transaction history' })
  @ApiResponse({ status: 200, description: 'Wallet transaction statements retrieved' })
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
  @Get(WALLET_ROUTES.DRIVERS)
  @Roles('admin')
  @ApiOperation({ summary: 'List all driver wallets across the fleet (admin)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by driver status (active, blocked, etc.)' })
  @ApiQuery({ name: 'search', required: false, description: 'Search by driver name or phone' })
  @ApiResponse({ status: 200, description: 'Driver wallets retrieved successfully' })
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
  @Get(WALLET_ROUTES.DRIVER_WALLET_BY_ID)
  @Roles('admin')
  @ApiOperation({ summary: 'Get driver wallet balance by driver ID (admin)' })
  @ApiParam({ name: 'driverId', description: 'Numeric Driver ID', example: 14 })
  @ApiResponse({ status: 200, description: 'Driver wallet retrieved successfully' })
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
  @Get(WALLET_ROUTES.DRIVER_TRANSACTIONS_BY_ID)
  @Roles('admin')
  @ApiOperation({ summary: 'Get transaction history for driver wallet (admin)' })
  @ApiParam({ name: 'driverId', description: 'Numeric Driver ID', example: 14 })
  @ApiResponse({ status: 200, description: 'Driver wallet transactions retrieved' })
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
  @Roles('admin')
  @ApiOperation({ summary: 'Get driver wallet overview by driver ID (admin)' })
  @ApiParam({ name: 'driverId', description: 'Numeric Driver ID', example: 14 })
  @ApiResponse({ status: 200, description: 'Driver wallet overview retrieved' })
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
  @Get(WALLET_ROUTES.DIRECT_DRIVER_TRANSACTIONS)
  @Roles('admin')
  @ApiOperation({ summary: 'Direct lookup for driver wallet transactions (admin)' })
  @ApiParam({ name: 'driverId', description: 'Numeric Driver ID', example: 14 })
  @ApiResponse({ status: 200, description: 'Driver transactions retrieved' })
  async getDriverWalletTransactionsDirect(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: data.transactions,
    };
  }

  /**
   * Endpoint: POST /api/v1/admin/wallet/credit
   * Allows administrators to issue governed manual credits with immutable audit logging.
   */
  @Post(WALLET_ROUTES.CREDIT)
  @Roles('admin')
  @ApiOperation({ summary: 'Credit driver wallet with mandatory category and justification (admin)' })
  @ApiBody({ type: AdminCreditWalletDto })
  @ApiResponse({ status: 201, description: 'Wallet credited successfully' })
  async creditWallet(
    @Body() dto: AdminCreditWalletDto | AdminAdjustWalletDto | CreditWalletDto,
    @Req() req: any,
  ) {
    const adminUser = {
      id: Number(req.user?.id || req.user?.sub || 1),
      name: req.user?.name || req.user?.email || 'Administrator',
      email: req.user?.email || 'admin@hired.com',
    };
    const auditMeta = {
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || req.connection?.remoteAddress,
      userAgent: req.headers?.['user-agent'],
    };

    if ('category' in dto && 'reason' in dto && dto.category && dto.reason) {
      const data = await this.walletService.adjustWalletWithAudit(
        { ...(dto as any), type: 'credit' },
        adminUser,
        auditMeta,
      );
      return {
        message: 'Driver wallet successfully credited and audit log recorded.',
        data,
      };
    }

    const data = await this.walletService.creditWallet(dto as CreditWalletDto);
    return {
      message: MESSAGES.WALLET.CREDITED,
      data,
    };
  }

  /**
   * Endpoint: POST /api/v1/admin/wallet/debit
   * Allows administrators to issue governed manual debits / deductions with immutable audit logging.
   */
  @Post(WALLET_ROUTES.DEBIT)
  @Roles('admin')
  @ApiOperation({ summary: 'Debit driver wallet deduction with mandatory justification (admin)' })
  @ApiBody({ type: AdminDebitWalletDto })
  @ApiResponse({ status: 201, description: 'Wallet debited successfully' })
  async debitWallet(
    @Body() dto: AdminDebitWalletDto | AdminAdjustWalletDto | DebitWalletDto,
    @Req() req: any,
  ) {
    const adminUser = {
      id: Number(req.user?.id || req.user?.sub || 1),
      name: req.user?.name || req.user?.email || 'Administrator',
      email: req.user?.email || 'admin@hired.com',
    };
    const auditMeta = {
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || req.connection?.remoteAddress,
      userAgent: req.headers?.['user-agent'],
    };

    if ('category' in dto && 'reason' in dto && dto.category && dto.reason) {
      const data = await this.walletService.adjustWalletWithAudit(
        { ...(dto as any), type: 'debit' },
        adminUser,
        auditMeta,
      );
      return {
        message: 'Driver wallet successfully debited and audit log recorded.',
        data,
      };
    }

    const data = await this.walletService.debitWallet(dto as DebitWalletDto);
    return {
      message: MESSAGES.WALLET.DEBITED,
      data,
    };
  }

  /**
   * Endpoint: POST /api/v1/admin/wallet/adjust
   * Unified endpoint for governed manual credit and debit balance adjustments.
   */
  @Post(WALLET_ROUTES.ADJUST)
  @Roles('admin')
  @ApiOperation({ summary: 'Governed credit or debit balance adjustment with audit trail (admin)' })
  @ApiResponse({ status: 201, description: 'Wallet balance adjusted successfully' })
  async adjustWallet(
    @Body() dto: AdminAdjustWalletDto,
    @Req() req: any,
  ) {
    const adminUser = {
      id: Number(req.user?.id || req.user?.sub || 1),
      name: req.user?.name || req.user?.email || 'Administrator',
      email: req.user?.email || 'admin@hired.com',
    };
    const auditMeta = {
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || req.connection?.remoteAddress,
      userAgent: req.headers?.['user-agent'],
    };

    const data = await this.walletService.adjustWalletWithAudit(dto, adminUser, auditMeta);
    return {
      message: `Driver wallet successfully ${dto.type === 'debit' ? 'debited' : 'credited'} and audit log recorded.`,
      data,
    };
  }
}
