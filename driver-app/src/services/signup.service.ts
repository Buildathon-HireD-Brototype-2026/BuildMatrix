import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";

import type {
  SendOtpRequest,
  SendOtpResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
  RegisterDriverRequest,
  RegisterDriverResponse,
  DriverAuthSettingsResponse,
} from "../types/signup";

export const sendDriverOtp = async (
  data: SendOtpRequest,
): Promise<SendOtpResponse> => {
  const response = await api.post<SendOtpResponse>(
    ENDPOINTS.AUTH.SEND_OTP,
    data,
  );

  return response.data;
};

export const verifyDriverOtp = async (
  data: VerifyOtpRequest,
): Promise<VerifyOtpResponse> => {
  const response =
    await api.post<VerifyOtpResponse>(
      ENDPOINTS.AUTH.VERIFY_OTP,
      data,
    );

  return response.data;
};

export const registerDriver = async (
  data: RegisterDriverRequest,
): Promise<RegisterDriverResponse> => {
  const response =
    await api.post<RegisterDriverResponse>(
      ENDPOINTS.AUTH.REGISTER,
      {
        ...data,
        name: data.name.trim(),
        email: data.email?.trim().toLowerCase(),
        phone: data.phone.trim(),
        password: data.password.trim(),
      },
    );

  return response.data;
};

export const getDriverAuthSettings = async (): Promise<DriverAuthSettingsResponse> => {
  const response = await api.get<DriverAuthSettingsResponse>(
    ENDPOINTS.AUTH.AUTH_SETTINGS,
  );
  return response.data;
};