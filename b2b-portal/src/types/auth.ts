export interface Credentials { email: string; password: string }
export interface CompanyUser {
  id: number; name: string; email: string; role: 'partner' | 'admin'; company_id?: number;
}
export interface Session { accessToken: string; refreshToken: string; user: CompanyUser }
export interface ApiResponse<T> { success: boolean; message: string; data: T }
export type ResetPasswordRequest = {
  email: string; newPassword: string; confirmPassword: string;
} & ({ otp: string; token?: never } | { token: string; otp?: never });
