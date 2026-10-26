import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";
import type {
  TripsResponse,
  TripDetailResponse,
  StartTripPayload,
  CloseTripPayload,
  AddExpensePayload,
  RouteEstimateResponse,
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

/**
 * DRV-203: Upload mandatory pre-trip identity selfie.
 * Endpoint: POST /api/v1/driver/trips/:tripId/selfie
 */
export const uploadTripSelfie = async (
  tripId: string | number,
  selfieUrl: string
): Promise<TripDetailResponse> => {
  const response = await api.post<TripDetailResponse>(
    ENDPOINTS.TRIPS.SELFIE(String(tripId)),
    { selfie_url: selfieUrl, start_selfie_url: selfieUrl }
  );
  return response.data;
};

/**
 * Fetch route estimation (distance, duration, coordinates, polyline) via backend proxy.
 * Endpoint: POST /api/v1/geo/estimate-route
 */
export const estimateTripRoute = async (
  pickup_location: string,
  drop_location: string
): Promise<RouteEstimateResponse> => {
  const response = await api.post<RouteEstimateResponse>(
    ENDPOINTS.GEO.ESTIMATE_ROUTE,
    {
      pickup_location,
      drop_location,
    }
  );
  return response.data;
};

/**
 * DRV-204 / Close Trip: Verify delivery OTP and close trip.
 * Transitions status from 'ongoing' -> 'completed'.
 * Endpoint: POST /api/v1/driver/trips/:tripId/close
 */
export const closeTrip = async (
  tripId: string | number,
  payload: CloseTripPayload
): Promise<TripDetailResponse> => {
  const response = await api.post<TripDetailResponse>(
    ENDPOINTS.TRIPS.CLOSE(String(tripId)),
    payload
  );
  return response.data;
};

/**
 * Log an operational expense (toll, parking, fuel, other) against this trip.
 * Endpoint: POST /api/v1/driver/trips/:tripId/expenses
 */
export const addTripExpense = async (
  tripId: string | number,
  payload: AddExpensePayload
): Promise<TripDetailResponse> => {
  const response = await api.post<TripDetailResponse>(
    ENDPOINTS.TRIPS.EXPENSES(String(tripId)),
    payload
  );
  return response.data;
};

