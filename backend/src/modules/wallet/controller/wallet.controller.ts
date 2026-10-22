import { Controller, Get, Post, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { WalletService } from '../service/wallet.service';
import { CreditWalletDto, DebitWalletDto } from '../validation/wallet.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { WALLET_ROUTES } from '../routes/wallet.routes';

@UseGuards(JwtAuthGuard)
@Controller([WALLET_ROUTES.ROOT, WALLET_ROUTES.ADMIN_ROOT])
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get(WALLET_ROUTES.DRIVER_WALLET)
  async getDriverWallet(@Param('driverId', ParseIntPipe) driverId: number) {
    const data = await this.walletService.getDriverWallet(driverId);
    return {
      message: MESSAGES.WALLET.BALANCE_RETRIEVED,
      data,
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
