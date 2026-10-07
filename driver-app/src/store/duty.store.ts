import { create } from "zustand";
import { storage } from "../utils/storage";

const DUTY_STORAGE_KEY = "hired_driver_duty_status";

interface DutyState {
  isOnline: boolean;
  isHydrated: boolean;
  toggleDuty: () => void;
  setOnline: (status: boolean) => void;
  hydrateDuty: () => Promise<void>;
}

export const useDutyStore = create<DutyState>((set, get) => {
  // Hydrate initial state from storage on startup
  (async () => {
    try {
      const stored = await storage.getItem(DUTY_STORAGE_KEY);
      if (stored !== null) {
        set({ isOnline: stored === "true", isHydrated: true });
      } else {
        set({ isHydrated: true });
      }
    } catch {
      set({ isHydrated: true });
    }
  })();

  return {
    isOnline: true,
    isHydrated: false,
    toggleDuty: () => {
      const next = !get().isOnline;
      set({ isOnline: next });
      storage.setItem(DUTY_STORAGE_KEY, String(next)).catch((err) => {
        console.warn("Failed to persist duty status", err);
      });
    },
    setOnline: (isOnline: boolean) => {
      set({ isOnline });
      storage.setItem(DUTY_STORAGE_KEY, String(isOnline)).catch((err) => {
        console.warn("Failed to persist duty status", err);
      });
    },
    hydrateDuty: async () => {
      try {
        const stored = await storage.getItem(DUTY_STORAGE_KEY);
        if (stored !== null) {
          set({ isOnline: stored === "true", isHydrated: true });
        } else {
          set({ isHydrated: true });
        }
      } catch {
        set({ isHydrated: true });
      }
    },
  };
});
