import { create } from "zustand";

interface DutyState {
  isOnline: boolean;
  toggleDuty: () => void;
  setOnline: (status: boolean) => void;
}

export const useDutyStore = create<DutyState>((set) => ({
  isOnline: true,
  toggleDuty: () => set((state) => ({ isOnline: !state.isOnline })),
  setOnline: (isOnline) => set({ isOnline }),
}));
