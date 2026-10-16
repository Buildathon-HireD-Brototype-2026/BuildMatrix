import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";
import type {
  TripsResponse,
  TripDetailResponse,
  StartTripPayload,
} from "../types/trip";

/**
 * DRV-201: Fetch all trips assigned to the currently authenticated driver.
 * Endpoint: GET /api/v1/driver/trips
 */
export const getDriverTrips = async (): Promise<TripsResponse> => {
  const response = await api.get<TripsResponse>(ENDPOINTS.TRIPS.LIST);
  return response.data;
};

/**
 * DRV-202: Fetch full details of an assigned trip by ID.
 * Backend enforces IDOR ownership verification (returns 404 if not assigned to this driver).
 * Endpoint: GET /api/v1/driver/trips/:tripId
 */
export const getTripDetails = async (
  tripId: string | number
): Promise<TripDetailResponse> => {
  const response = await api.get<TripDetailResponse>(
    ENDPOINTS.TRIPS.DETAIL(String(tripId))
  );
  return response.data;
};

/**
 * DRV-203: Start an assigned trip.
 * Transitions status from 'assigned' -> 'ongoing'.
 * Endpoint: POST /api/v1/driver/trips/:tripId/start
 */
export const startTrip = async (
  tripId: string | number,
  payload?: StartTripPayload
): Promise<TripDetailResponse> => {
  const response = await api.post<TripDetailResponse>(
    ENDPOINTS.TRIPS.START(String(tripId)),
    payload || {}
  );
  return response.data;
};
