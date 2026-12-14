import { WalletController } from './wallet.controller';
import { WalletService } from '../service/wallet.service';

describe('WalletController Role-Based Access Control', () => {
  let controller: WalletController;
  let service: Partial<WalletService>;

  beforeEach(() => {
    service = {
      resolveDriverId: jest.fn().mockResolvedValue(1),
      getDriverWallet: jest.fn().mockResolvedValue({ wallet: { balance: 500 }, transactions: [] } as any),
      getAllDriverWallets: jest.fn().mockResolvedValue([]),
      creditWallet: jest.fn().mockResolvedValue({ balance: 600 } as any),
      debitWallet: jest.fn().mockResolvedValue({ balance: 400 } as any),
      adjustWalletWithAudit: jest.fn().mockResolvedValue({ balance: 550 } as any),
    };
    controller = new WalletController(service as WalletService);
  });

  it('restricts admin-only endpoints to admin role', () => {
    const getAllRoles = Reflect.getMetadata('roles', controller.getAllDriverWallets);
    expect(getAllRoles).toEqual(['admin']);
    expect(getAllRoles).not.toContain('manager');

    const getAdminWalletRoles = Reflect.getMetadata('roles', controller.getAdminDriverWallet);
    expect(getAdminWalletRoles).toEqual(['admin']);

    const creditRoles = Reflect.getMetadata('roles', controller.creditWallet);
    expect(creditRoles).toEqual(['admin']);
    expect(creditRoles).not.toContain('manager');

    const debitRoles = Reflect.getMetadata('roles', controller.debitWallet);
    expect(debitRoles).toEqual(['admin']);
    expect(debitRoles).not.toContain('manager');

    const adjustRoles = Reflect.getMetadata('roles', controller.adjustWallet);
    expect(adjustRoles).toEqual(['admin']);
    expect(adjustRoles).not.toContain('manager');
  });

  it('permits driver and admin on personal wallet query', () => {
    const myWalletRoles = Reflect.getMetadata('roles', controller.getMyWallet);
    expect(myWalletRoles).toEqual(['driver', 'admin']);
    expect(myWalletRoles).not.toContain('manager');
  });
});
