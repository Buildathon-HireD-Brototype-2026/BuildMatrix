import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";
import type {
  DriverAvailabilitySlot,
  CreateAvailabilityPayload,
  UpdateAvailabilityPayload,
} from "../types/availability";

export interface AvailabilityResponse {
  message: string;
  data: DriverAvailabilitySlot[];
}

export interface SingleAvailabilityResponse {
  message: string;
  data: DriverAvailabilitySlot;
}

/**
 * Fetch availability slots for the logged in driver (with optional date range)
 */
export const getAvailabilitySlots = async (
  startDate?: string,
  endDate?: string
): Promise<DriverAvailabilitySlot[]> => {
  const params: Record<string, string> = {};
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;

  const response = await api.get<AvailabilityResponse>(ENDPOINTS.AVAILABILITY.LIST, {
    params,
  });
  return response.data?.data || [];
};

/**
 * Create a new availability / shift / leave slot
 */
export const createAvailabilitySlot = async (
  payload: CreateAvailabilityPayload
): Promise<DriverAvailabilitySlot> => {
  const response = await api.post<SingleAvailabilityResponse>(
    ENDPOINTS.AVAILABILITY.CREATE,
    payload
  );
  return response.data?.data;
};

/**
 * Update an existing shift slot
 */
export const updateAvailabilitySlot = async (
  id: number,
  payload: UpdateAvailabilityPayload
): Promise<DriverAvailabilitySlot> => {
  const response = await api.put<SingleAvailabilityResponse>(
    ENDPOINTS.AVAILABILITY.UPDATE(id),
    payload
  );
  return response.data?.data;
};

/**
 * Delete an unbooked availability slot
 */
export const deleteAvailabilitySlot = async (id: number): Promise<{ id: number }> => {
  const response = await api.delete<{ message: string; data: { id: number } }>(
    ENDPOINTS.AVAILABILITY.DELETE(id)
  );
  return response.data?.data;
};
