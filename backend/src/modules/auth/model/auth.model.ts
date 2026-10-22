export interface UserEntity {
  id: number;
  company_id?: number | null;
  name: string;
  email: string;
  phone?: string;
  password_hash: string;
  role: 'admin' | 'partner' | 'driver';
  status: 'active' | 'blocked' | 'pending' | 'inactive' | 'suspended' | string;
  kyc_status?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}
