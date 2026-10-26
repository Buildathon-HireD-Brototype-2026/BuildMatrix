export interface WalletAccount {
  id: string;
  userId?: string;
  companyId?: string;
  balance: number;
  currency: string;
  status: 'ACTIVE' | 'FROZEN' | 'SUSPENDED';
  updatedAt: string;
}
