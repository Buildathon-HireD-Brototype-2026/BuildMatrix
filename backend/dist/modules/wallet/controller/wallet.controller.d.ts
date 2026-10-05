import { WalletService } from '../service/wallet.service';
import { CreditWalletDto, DebitWalletDto } from '../validation/wallet.dto';
export declare class WalletController {
    private readonly walletService;
    constructor(walletService: WalletService);
    getDriverWallet(driverId: number): Promise<{
        message: "Wallet balance retrieved successfully";
        data: {
            wallet: import("../model/wallet.model").Wallet;
            transactions: import("../model/wallet.model").WalletTransaction[];
        };
    }>;
    creditWallet(dto: CreditWalletDto): Promise<{
        message: "Wallet credited successfully";
        data: import("../model/wallet.model").WalletTransaction;
    }>;
    debitWallet(dto: DebitWalletDto): Promise<{
        message: "Wallet debited successfully";
        data: import("../model/wallet.model").WalletTransaction;
    }>;
}
