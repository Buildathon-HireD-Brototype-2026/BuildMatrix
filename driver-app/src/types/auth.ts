export interface LoginRequest {
  phone: string;
  password: string;
}

export interface DriverUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: "driver";
  status?: string;
}

export interface LoginData {
  accessToken: string;
  refreshToken: string;
  user: DriverUser;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: LoginData;
}

export interface RefreshResponse {
  success: boolean;
  message: string;
  data: {
    accessToken: string;
    refreshToken?: string;
  };
}