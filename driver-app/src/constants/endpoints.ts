export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/driver/login",
    REFRESH: "/driver/refresh",

    SEND_OTP: "/driver/send-otp",
    VERIFY_OTP: "/driver/verify-otp",
    REGISTER: "/driver/register",
    AUTH_SETTINGS: "/driver/auth-settings",
    FORGOT_PASSWORD: "/driver/forgot-password",
    RESET_PASSWORD: "/driver/reset-password",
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
    SELFIE: (tripId: string) =>
      `/driver/trips/${tripId}/selfie`,
    CLOSE: (tripId: string) =>
      `/driver/trips/${tripId}/close`,
    EXPENSES: (tripId: string) =>
      `/driver/trips/${tripId}/expenses`,
  },

  WALLET: {
    BALANCE: "/driver/wallet",
    TRANSACTIONS: "/driver/wallet/transactions",
    EXPENSES: "/driver/expenses",
  },

  KYC: {
    STATE: "/drivers/kyc/state",
    UPLOAD_URL: "/drivers/kyc/upload-url",
    STEP_PERSONAL: "/drivers/kyc/step/personal",
    STEP_SELFIE: "/drivers/kyc/step/selfie",
    STEP_DOCUMENT: (type: string) => `/drivers/kyc/step/document/${type}`,
    STEP_NOMINEE: "/drivers/kyc/step/nominee",
    SUBMIT: "/drivers/kyc/submit",
    PINCODE: (pincode: string) => `/drivers/kyc/pincode/${pincode}`,
  },
  GEO: {
    PINCODE: (pincode: string) => `/geo/pincode/${pincode}`,
    ESTIMATE_ROUTE: "/geo/estimate-route",
  },
  AVAILABILITY: {
    LIST: "/drivers/availability",
    CREATE: "/drivers/availability",
    UPDATE: (id: number) => `/drivers/availability/${id}`,
    DELETE: (id: number) => `/drivers/availability/${id}`,
  },
} as const;
