# 🚗 HireD TMS — Driver Cross-Platform Mobile Application

The **HireD Driver App** is a cross-platform mobile application designed for fleet drivers to handle shift on-duty status, complete multi-step KYC compliance, execute assigned transport dispatches, validate pre-trip selfies, enter client 6-digit closing OTPs, and monitor instant digital wallet earnings.

Built with **React Native 0.86**, **Expo 57**, **React Native Web**, and **Zustand**.

---

## 📑 Table of Contents

1. [Overview & Tech Stack](#-overview--tech-stack)
2. [Quick Start: Normal Mode (Local `.env`)](#-quick-start-normal-mode-local-env)
3. [Quick Start: Infisical Mode (Centralized Secrets)](#-quick-start-infisical-mode-centralized-secrets)
4. [Environment Configuration](#-environment-configuration)
5. [Authentication & Dynamic OTP Verification](#-authentication--dynamic-otp-verification)
6. [Key Driver Workflows & Capabilities](#-key-driver-workflows--capabilities)
7. [Folder & Store Architecture](#-folder--store-architecture)
8. [API Integration & Endpoints Consumed](#-api-integration--endpoints-consumed)
9. [Verification & Build Testing](#-verification--build-testing)

---

## 🛠️ Overview & Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React Native 0.86 / Expo SDK 57 |
| **Web Runtime** | React Native Web 0.21 (Single codebase for Web, iOS, Android) |
| **Language** | TypeScript (~6.0) with Strict Type Safety |
| **State Management** | Zustand 5 (`useDutyStore`, `useSignupStore`) |
| **Form Validation** | React Hook Form with Zod Resolvers |
| **Storage Layer** | Cross-platform abstraction (`localStorage` on Web, `ExpoSecureStore` on Native) |
| **Camera & Media** | Expo Camera, Expo ImagePicker |
| **HTTP Client** | Axios with request interceptors & automatic JWT bearer handling |

---

## ⚡ Quick Start: Normal Mode (Local `.env`)

### 1. Install Dependencies
```bash
cd driver-app
npm install
```

### 2. Configure Local Environment (`.env`)
Create a `.env` file in `driver-app/`:
```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
```

### 3. Run the Application

Choose your target platform:

```bash
# Option A: Run in Web Browser (Default, runs at http://localhost:8081)
npm run web

# Option B: Start Interactive Metro Bundler (Expo Go on iOS/Android via QR Code)
npm run start

# Option C: Run on Android Emulator / Physical Device
npm run android

# Option D: Run on iOS Simulator (macOS with Xcode required)
npm run ios
```

---

## 🔐 Quick Start: Infisical Mode (Centralized Secrets)

The Driver App supports zero-config secret injection via [Infisical](https://infisical.com). The repository contains `.infisical.json` linking workspace `b289696d-a97c-4a5a-8a52-f9f41ab4929c` (environment: `front`).

### Option A: Direct Runtime Injection
Start the app with live secrets injected:
```bash
# Run on Web with Infisical secrets
npm run web:infisical
# Executes: infisical run --env=front -- expo start --web

# Start Metro Bundler with Infisical secrets
npm run start:infisical
# Executes: infisical run --env=front -- expo start
```

### Option B: Export Secrets to Local `.env`
Export secrets from the Infisical vault to a local `.env` file:
```bash
npm run pull:env
# Executes: infisical export --env=front --format=dotenv > .env

# Then start normally
npm run web
```

---

## ⚙️ Environment Configuration

| Variable | Type | Default | Description |
|---|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | String | `http://localhost:5000/api/v1` | URL of the HireD Backend NestJS API |

---

## 📲 Authentication & Dynamic OTP Verification

The registration and login flow adapts dynamically to admin settings:

```text
[ Step 1: Phone Input ] ──► [ Step 2: 6-Digit OTP ] ──► [ Step 3: Details & Password ]
```

### Dynamic OTP Modes:
- **Strict Mode (`otpVerificationEnabled: true`)**:
  - The driver receives a real 6-digit SMS OTP code.
  - No demo banners or autofill buttons are displayed on the screen.
- **Bypass / Demo Mode (`otpVerificationEnabled: false`)**:
  - When the admin disables OTP verification in the Admin Portal settings:
  - An informational notice card is displayed at the top of the OTP screen: `⚡ Verification Bypass Enabled by Admin • Admin Setup OTP: [demoOtp]`.
  - A one-tap button (`Fill Admin OTP`) is provided to automatically populate the 6 boxes and submit verification instantly.

---

## 🔑 Key Driver Workflows & Capabilities

### 1. 🟢 Persistent On-Duty Status (`useDutyStore`)
- Toggle between `On Duty` (ready to receive dispatches) and `Offline`.
- State is persisted cross-platform via [`storage.ts`](src/utils/storage.ts) (`localStorage` on Web, `SecureStore` on Native) and automatically hydrated on app launch.

### 2. 🪪 Multi-Step KYC Compliance Dossier
- Complete onboarding steps: Personal details, Driving License, Aadhaar Card, PAN Card, and Vehicle Registration (RC).
- **Under Review Protection**: Once submitted, steps are locked in read-only inspection mode to prevent unauthorized modifications while under administrative review.

### 3. 📅 Driver Availability Calendar
- Schedule upcoming working days, shifts, and leaves directly from the mobile navigation.

### 4. 🚖 End-to-End Trip Execution
1. **Assigned Dispatch**: Active trips surface directly on the home screen without acceptance hurdles.
2. **Pre-Trip Selfie Validation**: Mandatory selfie photo capture before departing (`POST /trips/:id/selfie`).
3. **Start Trip**: Tap to initiate navigation and transit logging.
4. **Log En-Route Expenses**: Record tolls, parking fees, and fuel surcharges with receipt photos.
5. **Customer 6-Digit Closing OTP**: At destination, driver enters the 6-digit closure OTP provided by the corporate client to finish the trip.

### 5. 💰 Instant Digital Wallet & Earnings Ledger
- Trip earnings are immediately calculated and credited to the driver's digital wallet upon OTP closure.
- Breakdown of base trip fare, platform split, bonus incentives, and logged expense reimbursements.

---

## 📂 Folder & Store Architecture

```text
driver-app/
├── assets/                    # App icons, splash screens, branding illustrations
├── src/
│   ├── components/            # Reusable UI component library
│   │   ├── common/            # AppHeader, stats cards, active trip card, status badges
│   │   ├── forms/             # Document pickers, selfie capture overlays, input controls
│   │   └── navigation/        # Bottom tab navigation bar, header action buttons
│   │
│   ├── constants/             # Application constants & theme tokens
│   │   ├── colors.ts          # Light and dark mode design system tokens
│   │   └── endpoints.ts       # Backend REST API endpoint constants
│   │
│   ├── context/               # React Context Providers
│   │   └── ThemeContext.tsx   # System theme detection & persistent mode override
│   │
│   ├── hooks/                 # Custom React hooks (useTheme, useLocation)
│   │
│   ├── screens/               # Mobile Application Screens
│   │   ├── auth/              # SignupPhoneScreen, SignupOtpScreen, SignupDetailsScreen, LoginScreen
│   │   ├── home/              # HomeScreen (compact header, on-duty toggle, active dispatch, stats)
│   │   ├── profile/           # Driver profile, KYC dossier status & vehicle settings
│   │   ├── trips/             # Assigned trips list, ongoing route tracker, selfie start & close
│   │   └── wallet/            # Digital wallet balance, payout breakdown & earnings history
│   │
│   ├── services/              # API clients & hardware integrations
│   │   ├── api.ts             # Central Axios instance with token interceptors
│   │   └── signup.service.ts  # Driver OTP, registration, and auth settings API client
│   │
│   ├── store/                 # Zustand Global State Management
│   │   ├── duty.store.ts      # Persistent On-Duty status store with auto-hydration
│   │   └── signup.store.ts    # Registration multistep store & auth settings
│   │
│   ├── types/                 # TypeScript interfaces (Trip, Driver, Wallet, Signup)
│   ├── utils/                 # Unified storage (localStorage on Web, SecureStore on Native)
│   └── validation/            # Zod validation schemas for forms & documents
│
├── app.json                   # Expo configuration manifest
├── index.ts                   # Application bootstrap entry point
├── package.json               # Dependencies & build scripts
└── tsconfig.json              # TypeScript compilation configuration
```

---

## 🌐 API Integration & Endpoints Consumed

| Feature | Method | Endpoint | Description |
|---|---|---|---|
| **Auth** | `POST` | `/api/v1/driver/send-otp` | Request 6-digit SMS OTP |
| **Auth** | `POST` | `/api/v1/driver/verify-otp` | Verify 6-digit OTP code |
| **Auth** | `POST` | `/api/v1/driver/register` | Complete driver registration profile |
| **Auth** | `GET` | `/api/v1/driver/auth-settings` | Check if OTP verification is bypassed |
| **Profile** | `GET` | `/api/v1/drivers/me` | Fetch logged-in driver's profile & KYC status |
| **KYC** | `POST` | `/api/v1/drivers/documents/upload` | Upload license, Aadhaar, PAN with R2 storage |
| **Trips** | `GET` | `/api/v1/trips/active` | Active assigned dispatch |
| **Trips** | `POST` | `/api/v1/trips/:id/selfie` | Upload pre-trip verification selfie |
| **Trips** | `POST` | `/api/v1/trips/:id/start` | Start ongoing trip |
| **Trips** | `POST` | `/api/v1/trips/:id/complete` | Complete trip with customer's 6-digit OTP |
| **Trips** | `POST` | `/api/v1/trips/:id/expenses` | Log trip expense receipts |
| **Wallet** | `GET` | `/api/v1/wallet/balance` | Real-time digital wallet balance |
| **Wallet** | `GET` | `/api/v1/wallet/transactions` | Earnings history & trip payout ledger |

---

## 🧪 Verification & Build Testing

```bash
# Verify TypeScript strict type-checking
npx tsc --noEmit

# Run on Web for immediate browser inspection
npm run web
```
The driver mobile app compiles cleanly with zero TypeScript errors across all native and web targets.
