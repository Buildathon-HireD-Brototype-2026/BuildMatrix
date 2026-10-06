export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/driver/login",
    REFRESH: "/driver/refresh",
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