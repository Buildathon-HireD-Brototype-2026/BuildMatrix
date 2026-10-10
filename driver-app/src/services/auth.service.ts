import { api } from "./api";

import { ENDPOINTS } from "../constants/endpoints";
import type {
  LoginRequest,
  LoginResponse,
} from "../types/auth";

export const loginDriver = async (
  credentials: LoginRequest,
): Promise<LoginResponse> => {
  const response = await api.post<LoginResponse>(
    ENDPOINTS.AUTH.LOGIN,
    {
      phone: credentials.phone.trim(),
      password: credentials.password.trim(),
    },
  );

  return response.data;
};