import { WalletRepository } from '../repository/wallet.repository';
import { CreditWalletDto, DebitWalletDto } from '../validation/wallet.dto';
import { Wallet, WalletTransaction } from '../model/wallet.model';
export declare class WalletService {
    private readonly walletRepository;
    constructor(walletRepository: WalletRepository);
    getDriverWallet(driverId: number): Promise<{
        wallet: Wallet;
        transactions: WalletTransaction[];
    }>;
    creditWallet(dto: CreditWalletDto): Promise<WalletTransaction>;
    debitWallet(dto: DebitWalletDto): Promise<WalletTransaction>;
}
