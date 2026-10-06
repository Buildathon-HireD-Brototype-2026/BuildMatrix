export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/driver/login",
    REFRESH: "/driver/refresh",

    SEND_OTP: "/driver/send-otp",
    VERIFY_OTP: "/driver/verify-otp",
    REGISTER: "/driver/register",
  },

  DRIVER: {
    PROFILE: "/driver/profile",
    DOCUMENTS: "/driver/documents",
  },

  TRIPS: {
    LIST: "/driver/trips",
    DETAIL: (tripId: string) =>
      `/driver/trips/${tripId}`,
    START: (tripId: string) =>
      `/driver/trips/${tripId}/start`,
    CLOSE: (tripId: string) =>
      `/driver/trips/${tripId}/close`,
    EXPENSES: (tripId: string) =>
      `/driver/trips/${tripId}/expenses`,
  },

  WALLET: {
    BALANCE: "/driver/wallet",
    TRANSACTIONS: "/driver/wallet/transactions",
  },
} as const;