import { create } from "zustand";

interface SignupState {
  phone: string;
  isPhoneVerified: boolean;
  otpVerificationEnabled: boolean;
  demoOtp: string;

  setPhone: (phone: string) => void;
  setPhoneVerified: (verified: boolean) => void;
  setAuthSettings: (settings: { otpVerificationEnabled: boolean; demoOtp: string }) => void;
  reset: () => void;
}

export const useSignupStore = create<SignupState>((set) => ({
  phone: "",
  isPhoneVerified: false,
  otpVerificationEnabled: true,
  demoOtp: "123456",

  setPhone: (phone) => set({ phone }),

  setPhoneVerified: (isPhoneVerified) =>
    set({ isPhoneVerified }),

  setAuthSettings: (settings) =>
    set({
      otpVerificationEnabled: settings.otpVerificationEnabled,
      demoOtp: settings.demoOtp,
    }),

  reset: () =>
    set({
      phone: "",
      isPhoneVerified: false,
      otpVerificationEnabled: true,
      demoOtp: "123456",
    }),
}));


