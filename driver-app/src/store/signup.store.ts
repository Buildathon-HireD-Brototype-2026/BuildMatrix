import { create } from "zustand";

interface SignupState {
  phone: string;
  isPhoneVerified: boolean;

  setPhone: (phone: string) => void;
  setPhoneVerified: (verified: boolean) => void;
  reset: () => void;
}

export const useSignupStore = create<SignupState>((set) => ({
  phone: "",
  isPhoneVerified: false,

  setPhone: (phone) => set({ phone }),

  setPhoneVerified: (isPhoneVerified) =>
    set({ isPhoneVerified }),

  reset: () =>
    set({
      phone: "",
      isPhoneVerified: false,
    }),
}));


