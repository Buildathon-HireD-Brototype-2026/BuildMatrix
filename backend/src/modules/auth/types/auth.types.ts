export interface JwtPayload {
  sub: number;
  email?: string | null;
  phone?: string | null;
  role: 'admin' | 'partner' | 'driver';
  company_id?: number | null;
  kyc_status?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    name: string;
    email?: string | null;
    phone?: string | null;
    role: string;
    status: string;
    company_id?: number | null;
    kyc_status?: string | null;
  };
}
