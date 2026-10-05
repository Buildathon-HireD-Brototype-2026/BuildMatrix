export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
  },

  DRIVER: {
    PROFILE: "/drivers/me",
    DOCUMENTS: "/drivers/me/documents",
    AVAILABILITY: "/drivers/me/availability",
  },

  TRIPS: {
    LIST: "/trips",
    DETAIL: (tripId: string) => `/trips/${tripId}`,
    CLOSE: (tripId: string) => `/trips/${tripId}/close`,
    EXPENSES: (tripId: string) => `/trips/${tripId}/expenses`,
  },

  WALLET: {
    BALANCE: "/wallet",
    TRANSACTIONS: "/wallet/transactions",
  },
} as const;