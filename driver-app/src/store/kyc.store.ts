import { create } from "zustand";
import { getKycState } from "../services/kyc.service";
import { useAuthStore } from "./auth.store";
import type { KycState } from "../types/kyc";

interface KycStoreState {
  kycState: KycState | null;
  isLoading: boolean;
  lastFetchedAt: number | null;

  /**
   * Fetch current KYC verification status.
   * - If already active in memory or user profile and not force: SKIPS network call completely.
   * - If cached within TTL (5 minutes) and not force: SKIPS network call.
   * - Deduplicates concurrent in-flight requests.
   */
  fetchKycState: (force?: boolean) => Promise<KycState | null>;

  /**
   * Directly sets the in-memory KYC state and updates the auth store.
   */
  setKycState: (state: KycState | null) => void;

  /**
   * Clears in-memory KYC cache (called on logout).
   */
  reset: () => void;
}

// 5 minutes in-memory cache TTL for non-active verification states
const KYC_CACHE_TTL_MS = 5 * 60 * 1000;

// Shared in-flight promise to prevent concurrent identical requests
let inFlightPromise: Promise<KycState | null> | null = null;

export const useKycStore = create<KycStoreState>((set, get) => ({
  kycState: null,
  isLoading: false,
  lastFetchedAt: null,

  fetchKycState: async (force = false) => {
    const { kycState, lastFetchedAt } = get();
    const currentUser = useAuthStore.getState().user;

    // 1. If driver is ALREADY active (verified), skip API call entirely unless explicitly forced
    if (!force) {
      if (kycState?.status === "active") {
        return kycState;
      }
      if (currentUser?.kyc_status === "active") {
        const activeState: KycState = kycState || {
          driver_id: currentUser.id,
          user_id: currentUser.id,
          name: currentUser.name,
          email: currentUser.email,
          phone: currentUser.phone || null,
          status: "active",
          kyc_current_step: 5,
          date_of_birth: null,
          gender: null,
          address: null,
          rejection_reason: null,
          rejected_fields: null,
          selfie_url: null,
          nominee_name: null,
          nominee_relationship: null,
          nominee_dob: null,
          nominee_id_url: null,
          documents: [],
        };
        if (!kycState) {
          set({ kycState: activeState, lastFetchedAt: Date.now() });
        }
        return activeState;
      }

      // 2. If cached recently within TTL, skip API call
      if (
        kycState &&
        lastFetchedAt &&
        Date.now() - lastFetchedAt < KYC_CACHE_TTL_MS
      ) {
        return kycState;
      }
    }

    // 3. Deduplicate simultaneous in-flight requests
    if (inFlightPromise) {
      return inFlightPromise;
    }

    set({ isLoading: true });

    inFlightPromise = (async () => {
      try {
        const res = await getKycState();
        if (res && res.data) {
          const freshState = res.data;
          set({
            kycState: freshState,
            lastFetchedAt: Date.now(),
            isLoading: false,
          });

          // Sync KYC status to authenticated user profile in RAM/storage if changed
          if (
            freshState.status &&
            useAuthStore.getState().user?.kyc_status !== freshState.status
          ) {
            useAuthStore.getState().updateUser({ kyc_status: freshState.status });
          }
          return freshState;
        }
        return null;
      } catch (err) {
        console.warn("[KycStore] Failed to fetch KYC state:", err);
        return get().kycState;
      } finally {
        set({ isLoading: false });
        inFlightPromise = null;
      }
    })();

    return inFlightPromise;
  },

  setKycState: (state) => {
    set({
      kycState: state,
      lastFetchedAt: state ? Date.now() : null,
    });
    if (
      state?.status &&
      useAuthStore.getState().user?.kyc_status !== state.status
    ) {
      useAuthStore.getState().updateUser({ kyc_status: state.status });
    }
  },

  reset: () => {
    set({
      kycState: null,
      isLoading: false,
      lastFetchedAt: null,
    });
    inFlightPromise = null;
  },
}));
