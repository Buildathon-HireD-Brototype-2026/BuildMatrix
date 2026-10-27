export interface CompanyUser {
  id: number | string;
  email: string;
  name: string;
  role: string;
  phone?: string | null;
  status?: string;
  company_id?: number | null;
  avatarUrl?: string;
  createdAt?: string;
}

export interface Credentials {
  email: string;
  password?: string;
}

export type LoginCredentials = Credentials;

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: CompanyUser;
}

export type AuthResponse = Session;

export interface ResetPasswordRequest {
  email: string;
  otp?: string;
  token?: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordResponse {
  message?: string;
  bypass?: boolean;
  demoOtp?: string;
  otpVerificationEnabled?: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code?: string;
    message: string;
  };
}

export interface AuthState {
  user: CompanyUser | null;
  token: string | null;
  refreshToken: string | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface AuthContextType extends AuthState {
  login: (credentials: Credentials) => Promise<void>;
  logout: () => Promise<void>;
  setSession: (session: Session) => void;
  refreshProfile: () => Promise<void>;
}
