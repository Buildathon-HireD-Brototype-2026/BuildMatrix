import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";
import type {
  DriverProfileResponse,
  UpdateDriverProfilePayload,
  UpdateDriverProfileResponse,
} from "../types/profile";

export const getDriverProfile = async (): Promise<DriverProfileResponse> => {
  const response = await api.get<DriverProfileResponse>(
    ENDPOINTS.DRIVER.PROFILE,
  );
  return response.data;
};

export const updateDriverProfile = async (
  payload: UpdateDriverProfilePayload,
): Promise<UpdateDriverProfileResponse> => {
  const response = await api.patch<UpdateDriverProfileResponse>(
    ENDPOINTS.DRIVER.PROFILE,
    payload,
  );
  return response.data;
};
