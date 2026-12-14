import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getDriverTrips,
  getTripDetails,
  startTrip,
  closeTrip,
  addTripExpense,
} from '../../services/trip.service';
import { getDriverWallet, getDriverExpenses, DriverWalletData } from '../../services/wallet.service';
import { getAvailabilitySlots, createAvailabilitySlot } from '../../services/availability.service';
import { getDriverProfile } from '../../services/profile.service';
import {
  getKycState,
  saveKycPersonal,
  saveKycSelfie,
  saveKycDocument,
  saveKycNominee,
  submitKyc,
} from '../../services/kyc.service';
import type { Trip, StartTripPayload, CloseTripPayload, AddExpensePayload } from '../../types/trip';
import type { DriverAvailabilitySlot, CreateAvailabilityPayload } from '../../types/availability';
import type { DriverProfile } from '../../types/profile';
import type {
  KycState,
  KycPersonalPayload,
  KycSelfiePayload,
  KycDocumentPayload,
  KycNomineePayload,
} from '../../types/kyc';

export const DRIVER_QUERY_KEYS = {
  trips: ['driver', 'trips'] as const,
  trip: (id: string | number) => ['driver', 'trip', String(id)] as const,
  wallet: ['driver', 'wallet'] as const,
  expenses: ['driver', 'expenses'] as const,
  availability: (start?: string, end?: string) => ['driver', 'availability', start, end] as const,
  profile: ['driver', 'profile'] as const,
  kyc: ['driver', 'kyc'] as const,
};

/**
 * Hook to fetch and cache driver's assigned & active trips.
 * Polls every 30 seconds for new dispatches or state changes.
 */
export function useDriverTripsQuery(options?: { refetchInterval?: number; enabled?: boolean }) {
  return useQuery<Trip[]>({
    queryKey: DRIVER_QUERY_KEYS.trips,
    queryFn: async () => {
      const res = await getDriverTrips();
      return res?.data || [];
    },
    refetchInterval: options?.refetchInterval ?? 30000,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch detailed trip telemetry and stop coordinates.
 */
export function useTripDetailQuery(tripId: string | number, enabled = true) {
  return useQuery({
    queryKey: DRIVER_QUERY_KEYS.trip(tripId),
    queryFn: async () => {
      const res = await getTripDetails(tripId);
      return res?.data;
    },
    enabled: Boolean(tripId) && enabled,
  });
}

/**
 * Hook to fetch driver's wallet and ledger transactions.
 */
export function useDriverWalletQuery(enabled = true) {
  return useQuery<DriverWalletData | null>({
    queryKey: DRIVER_QUERY_KEYS.wallet,
    queryFn: async () => {
      const res = await getDriverWallet();
      return res?.data || null;
    },
    enabled,
  });
}

/**
 * Hook to fetch driver's availability schedule and leaves.
 */
export function useDriverAvailabilityQuery(startDate?: string, endDate?: string, enabled = true) {
  return useQuery<DriverAvailabilitySlot[]>({
    queryKey: DRIVER_QUERY_KEYS.availability(startDate, endDate),
    queryFn: async () => {
      const slots = await getAvailabilitySlots(startDate, endDate);
      return slots || [];
    },
    enabled,
  });
}

/**
 * Hook to fetch driver's profile dossier.
 */
export function useDriverProfileQuery(enabled = true) {
  return useQuery<DriverProfile | null>({
    queryKey: DRIVER_QUERY_KEYS.profile,
    queryFn: async () => {
      const res = await getDriverProfile();
      return res?.data || null;
    },
    enabled,
  });
}

/**
 * Hook to fetch centralized route expenses.
 */
export function useDriverExpensesQuery(enabled = true) {
  return useQuery({
    queryKey: DRIVER_QUERY_KEYS.expenses,
    queryFn: async () => {
      const res = await getDriverExpenses();
      return res?.data;
    },
    enabled,
  });
}

/**
 * Hook to fetch driver's KYC status and verification documents.
 */
export function useDriverKycQuery(enabled = true) {
  return useQuery<KycState | null>({
    queryKey: DRIVER_QUERY_KEYS.kyc,
    queryFn: async () => {
      const res = await getKycState();
      return res?.data || null;
    },
    enabled,
  });
}

/**
 * Mutation hook for starting a trip.
 */
export function useStartTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, payload }: { tripId: string | number; payload?: StartTripPayload }) =>
      startTrip(tripId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.trips });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.trip(variables.tripId) });
    },
  });
}

/**
 * Mutation hook for closing a trip with OTP verification.
 */
export function useCloseTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, payload }: { tripId: string | number; payload: CloseTripPayload }) =>
      closeTrip(tripId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.trips });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.trip(variables.tripId) });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.wallet });
    },
  });
}

/**
 * Mutation hook for adding a trip expense (toll, parking, fuel).
 */
export function useAddTripExpenseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, payload }: { tripId: string | number; payload: AddExpensePayload }) =>
      addTripExpense(tripId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.trip(variables.tripId) });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.expenses });
    },
  });
}

/**
 * Mutation hook for adding an availability or leave slot.
 */
export function useCreateAvailabilityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAvailabilityPayload) => createAvailabilitySlot(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver', 'availability'] });
    },
  });
}

/**
 * Mutation hook for saving KYC personal details.
 */
export function useSaveKycPersonalMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: KycPersonalPayload) => saveKycPersonal(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.kyc });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.profile });
    },
  });
}

/**
 * Mutation hook for saving KYC profile selfie.
 */
export function useSaveKycSelfieMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: KycSelfiePayload) => saveKycSelfie(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.kyc });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.profile });
    },
  });
}

/**
 * Mutation hook for saving a KYC document slot.
 */
export function useSaveKycDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, payload }: { type: string; payload: KycDocumentPayload }) =>
      saveKycDocument(type, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.kyc });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.profile });
    },
  });
}

/**
 * Mutation hook for saving KYC nominee details.
 */
export function useSaveKycNomineeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: KycNomineePayload) => saveKycNominee(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.kyc });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.profile });
    },
  });
}

/**
 * Mutation hook for submitting final KYC dossier for admin review.
 */
export function useSubmitKycMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => submitKyc(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.kyc });
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.profile });
    },
  });
}
