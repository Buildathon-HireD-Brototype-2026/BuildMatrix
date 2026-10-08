# 🚗 HireD TMS - Driver Mobile Application

The **HireD Driver App** is a cross-platform mobile application designed for commercial drivers to manage daily on-duty shifts, execute assigned dispatches, upload compliance documents, track real-time trip progress, log travel expenses, and monitor instant earnings.

Built with **React Native 0.86**, **Expo 57**, **React Native Web**, and **Zustand**.

---

## ⚡ Quick Start

```bash
# 1. Navigate to driver app
cd driver-app

# 2. Install dependencies
npm install

# 3. Start Expo development server (Interactive Metro CLI)
npm run start

# 4. Run on Web in browser
npm run web

# 5. Run on Android emulator / device
npm run android

# 6. Run on iOS simulator (macOS required)
npm run ios
```

---

## 📂 Project & Folder Structure

The application follows an organized mobile domain architecture:

```text
driver-app/
├── assets/                    # App icons, splash screens, branding logos
│   └── images/                # Static illustrations & HireD brand assets
│
├── src/
│   ├── components/            # Reusable mobile UI components
│   │   ├── common/            # AppHeader, stats cards, active trip card, status badges
│   │   ├── forms/             # Document pickers, selfie capture overlays, input controls
│   │   └── navigation/        # Bottom tab navigation bar, header action buttons
│   │
│   ├── constants/             # Application constants
│   │   └── colors.ts          # Light and dark mode design system tokens
│   │
│   ├── context/               # React Context Providers
│   │   └── ThemeContext.tsx   # System theme detection & persistent mode override
│   │
│   ├── hooks/                 # Custom React hooks (useTheme, useTrips, useLocation)
│   │
│   ├── screens/               # Mobile Application Screens
│   │   ├── auth/              # Driver authentication & phone OTP login
│   │   ├── home/              # HomeScreen (compact header, on-duty toggle, active dispatch, stats)
│   │   ├── profile/           # Driver profile, license details, document status & settings
│   │   ├── trips/             # Assigned trips list, ongoing route tracker, selfie start & close
│   │   └── wallet/            # Digital wallet balance, payout breakdown & earnings history
│   │
│   ├── services/              # API clients & native device hardware integrations
│   │   └── api.ts             # Axios client with bearer token headers
│   │
│   ├── store/                 # Zustand Global State Management
│   │   └── duty.store.ts      # Persistent On-Duty status store with auto-hydration
│   │
│   ├── types/                 # TypeScript interfaces (Trip, Driver, Wallet, Theme)
│   ├── utils/                 # Helper utilities
│   │   └── storage.ts         # Unified storage (localStorage on Web, SecureStore on Native)
│   └── validation/            # Zod validation schemas for forms & documents
│
├── app.json                   # Expo configuration manifest
├── index.ts                   # Application bootstrap entry point
├── package.json               # Dependencies & build scripts
└── tsconfig.json              # TypeScript compilation configuration
```

---

## 🔄 Trip Execution Flow for Drivers

Drivers experience a streamlined, non-blocking trip workflow:

1. **Direct Visibility**: Assigned trips surface immediately on the dashboard and trips screen without any accept/reject hurdle.
2. **Start Trip with Selfie**: Driver snaps a verification selfie before departure (`POST /trips/:id/start`).
3. **Log Expenses**: Driver records en-route tolls, parking, and fuel receipts directly against the trip.
4. **OTP Completion with Selfie**: At destination, driver collects the 6-digit OTP from the customer and captures a completion selfie (`POST /trips/:id/close`).
5. **Instant Wallet Credit**: Trip earnings are credited to the driver's digital wallet in real time.

---

## ⚙️ Duty State Persistence (`useDutyStore`)

- **State**: Tracks whether the driver is `On Duty` or `Offline`.
- **Storage Layer**: Persisted cross-platform via [`src/utils/storage.ts`](src/utils/storage.ts) under key `hired_driver_duty_status`.
  - **Web**: Browser `localStorage`.
  - **Native iOS / Android**: `ExpoSecureStore`.
- **Auto-Hydration**: State is automatically restored on app mount, preventing accidental duty resets across app restarts or page reloads.
