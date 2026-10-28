import { create } from "zustand";

interface ForgotPasswordState {
  phone: string;
  isBypassActive: boolean;
  demoOtp: string;

  setPhone: (phone: string) => void;
  setForgotPasswordData: (data: {
    phone: string;
    isBypassActive?: boolean;
    demoOtp?: string;
  }) => void;
  reset: () => void;
}

export const useForgotPasswordStore = create<ForgotPasswordState>((set) => ({
  phone: "",
  isBypassActive: false,
  demoOtp: "",

  setPhone: (phone) => set({ phone: (phone || "").replace(/\D/g, "").slice(0, 10) }),

  setForgotPasswordData: (data) =>
    set({
      phone: (data.phone || "").replace(/\D/g, "").slice(0, 10),
      isBypassActive: Boolean(data.isBypassActive),
      demoOtp: data.demoOtp || "",
    }),

  reset: () =>
    set({
      phone: "",
      isBypassActive: false,
      demoOtp: "",
    }),
}));
