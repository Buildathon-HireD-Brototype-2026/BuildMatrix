# 🚗 HireD TMS — Driver Cross-Platform Mobile Application

The **HireD Driver App** is a cross-platform mobile application built with **React Native** and **Expo SDK 57** for commercial drivers. It manages daily duty shifts, multi-step KYC verification, assigned dispatch execution, pre-trip selfie validation, client delivery OTP verification, and instant digital wallet earnings.

Runs seamlessly on **Android**, **iOS**, and **Web** from a single TypeScript codebase.

---

## 📑 Table of Contents

- [1. Purpose & Core Responsibilities](#1-purpose--core-responsibilities)
- [2. Technology Stack](#2-technology-stack)
- [3. Internal Folder & App Router Structure](#3-internal-folder--app-router-structure)
- [4. Prerequisites](#4-prerequisites)
- [5. Environment Configuration](#5-environment-configuration)
- [6. Installation & Execution Modes](#6-installation--execution-modes)
- [7. Verification & Type Checking](#7-verification--type-checking)
- [8. Integration & Key Driver Workflows](#8-integration--key-driver-workflows)
- [9. Mobile Device Networking & Troubleshooting](#9-mobile-device-networking--troubleshooting)
- [10. Related Documentation](#10-related-documentation)

---

## 1. Purpose & Core Responsibilities

The Driver App empowers drivers with an intuitive, real-time operating interface:

- **Driver Onboarding & Multi-Step KYC**: Guiding new drivers through phone verification, personal information, driving license, Aadhaar, PAN card, and nominee registration with instant pincode resolution.
- **Dynamic OTP Signup**: Automatically adapts between live SMS verification and administrative bypass mode based on platform settings.
- **Trip Execution & Milestones**: Viewing assigned dispatches, navigating routes, capturing pre-trip identity selfies, and starting transit.
- **Delivery Closure & OTP Verification**: Confirming arrival and completing trips by entering the client's 6-digit closing OTP alongside a closure selfie.
- **Confidential Driver Payouts**: Displays strictly the driver's designated revenue share (e.g. 30% of fare), keeping corporate rates and partner margins confidential.
- **Digital Wallet & Ledger**: Tracking accumulated earnings, instant trip payout credits, and transaction history.
- **Duty Shift Management**: One-tap toggle for on-duty and off-duty availability.

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Framework** | React Native | `0.86.3` | Mobile application runtime |
| **Tooling** | Expo SDK | `~57.0.30` | Managed workflow & development toolchain |
| **Navigation** | Expo Router | `~57.0.28` | File-system-based routing with tab bar navigation |
| **Web Runtime** | React Native Web | `^0.21.2` | Browser compatibility layer for Web execution |
| **Language** | TypeScript | `~6.0.3` | Strict type safety |
| **State Management**| Zustand | `^5.0.15` | Fast, lightweight global state (`auth.store`, `duty.store`) |
| **Form Handling** | React Hook Form & Zod | `^7.89.0` / `^4.6.5` | Schema-driven form validation |
| **Camera & Media** | Expo Camera & ImagePicker | `~57.0.6` / `~57.0.20` | Identity selfie and document photo capture |
| **Notifications** | Expo Notifications | `~57.0.23` | Device token registration and push notifications |
| **Secure Storage** | Expo SecureStore | `~57.0.4` | Encrypted JWT persistence on native devices |

---

## 3. Internal Folder & App Router Structure

```text
driver-app/
├── app/                           # Expo Router File-System Navigation
│   ├── (auth)/                    # Authentication group (login, signup, OTP verify)
│   ├── (main)/                    # Protected main app group (tab layout & navigation)
│   │   ├── _layout.tsx            # Main bottom tabs layout (Home, Trips, Calendar, Wallet, Profile)
│   │   ├── index.tsx              # Home / Duty shift dashboard
│   │   ├── trips.tsx              # Assigned & ongoing trips list
│   │   ├── calendar.tsx           # Monthly driver availability calendar
│   │   ├── wallet.tsx             # Digital wallet balance & transactions
│   │   └── profile.tsx            # Driver profile & KYC compliance status
│   ├── trip/[id].tsx              # Detailed trip screen (milestones, route, selfies, OTP modal)
│   └── _layout.tsx                # Root stack router with theme provider & push notification listeners
│
├── src/
│   ├── components/                # Reusable UI controls (buttons, badges, inputs, tab icons)
│   ├── constants/                 # Theme palettes, typography tokens, endpoint configs
│   ├── hooks/                     # Custom React hooks (useTheme, useDuty)
│   ├── screens/                   # Screen controllers
│   │   ├── auth/                  # LoginScreen, RegisterScreen, OtpScreen
│   │   ├── kyc/                   # KycWizardScreen (multi-step onboarding flow)
│   │   ├── trips/                 # TripsScreen, TripDetailsScreen
│   │   └── wallet/                # WalletScreen
│   ├── services/                  # Network APIs (api.ts, auth.service, pushNotification.service)
│   ├── store/                     # Zustand state stores (auth.store, duty.store)
│   └── types/                     # Shared TypeScript interfaces (Trip, Driver, Wallet)
│
├── package.json
└── tsconfig.json
```

---

## 4. Prerequisites

- **Node.js**: `v20.x` LTS or `v22.x` (v18+ supported).
- **npm**: `v9.x` or higher.
- **Expo Go App** *(for mobile testing)*: Installed on your physical Android or iOS device from Google Play Store or Apple App Store.
- **Android Studio / Xcode** *(optional)*: Required only if compiling native development builds (`npm run android` / `npm run ios`).

---

## 5. Environment Configuration

Copy the example file to `.env`:

```bash
cp .env.example .env
```

### Environment Variables

| Variable | Type | Default | Description |
|---|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | String | `http://localhost:5000/api/v1` | URL of the HireD Backend REST API |
| `EXPO_PUBLIC_APP_ENV` | String | `development` | Application environment label |

> [!IMPORTANT]
> **Physical Mobile Device Setup**: When testing on a real phone via Expo Go over Wi-Fi, change `localhost` in `.env` to your PC's local Wi-Fi IP address (e.g., `http://<YOUR_LOCAL_IP>:5000/api/v1`). Both your PC and phone must be on the same local network.

---

## 6. Installation & Execution Modes

### 1. Install Dependencies

```bash
npm install
```

### 2. Infisical Secrets Setup (Recommended)

The Driver App is mapped to Infisical via `.infisical.json` and `.infisical.yaml` using the `--env=front` scope.

1. **Install Infisical CLI** (if not already installed):
   - **Windows**: `winget install Infisical.Infisical` or `npm install -g @infisical/cli`
   - **macOS**: `brew install infisical/get-cli/infisical`
   - **Linux**: `curl -1sLf 'https://dl.cloudsmith.io/public/infisical/infisical-cli/setup.deb.sh' | sudo -E bash && sudo apt-get install -y infisical`
2. **Authenticate with Vault**:
   ```bash
   infisical login
   ```
3. **Pull Local `.env` (Optional / Offline)**:
   ```bash
   npm run pull:env
   ```

### 3. Choose Your Execution Target

#### Option A: Web Browser (Fastest for Development)
Runs the application as a responsive Progressive Web App in your browser:
```bash
# Recommended with Infisical secrets injection:
npm run web:infisical

# Standalone mode with local .env file:
npm run web
```
Open your browser at: **[http://localhost:8081](http://localhost:8081)**.

#### Option B: Expo Go on Mobile (iOS / Android)
Starts Metro Bundler and outputs a QR code:
```bash
# Recommended with Infisical secrets injection:
npm run start:infisical

# Standalone mode with local .env file:
npm run start
```
- **Android**: Open the **Expo Go** app and scan the terminal QR code.
- **iOS**: Open the native **Camera** app, point at the QR code, and open with Expo Go.

#### Option C: Android Emulator
```bash
npm run android
```

#### Option D: iOS Simulator (macOS required)
```bash
npm run ios
```

---

## 7. Verification & Type Checking

Ensure full TypeScript compliance across all screens, stores, and services:

```bash
npx tsc --noEmit
```

---

## 8. Integration & Key Driver Workflows

### 1. Dynamic OTP Signup & Verification
1. Driver submits phone number (`POST /api/v1/driver/send-otp`).
2. The app queries `GET /api/v1/driver/auth-settings`. If bypass mode is active, the app automatically pre-fills the configured demo OTP (e.g. `123456`).
3. Driver verifies code (`POST /api/v1/driver/verify-otp`) and sets up their password.

### 2. Multi-Step KYC Dossier Submission
- Steps: Personal Information ➔ Driving License ➔ Aadhaar Card ➔ PAN Card ➔ Nominee Details.
- Pincode autocomplete queries `/api/v1/geo/postal/lookup/:pincode` for instant district and state population.
- Once submitted, driver profile status becomes `under_review` until approved by an administrator in the Admin Portal.

### 3. Trip Execution & Payout Lifecycle
1. **Assignment**: Driver receives push notification and reviews assigned trip on the Trips tab.
2. **Pre-Trip Selfie**: Driver captures and uploads an identity selfie (`POST /api/v1/trips/:id/selfie`).
3. **Start Trip**: Driver begins trip (`POST /api/v1/trips/:id/start`).
4. **Completion**: Driver arrives at delivery destination and requests the 6-digit closing OTP from the client receiver.
5. **Wallet Credit**: Driver submits the OTP and final closure photo. The backend verifies the code, closes the trip, and automatically credits the driver's wallet with their designated share (`driver_share_amount`).

### 4. Mobile Token Refresh Architecture
- **JSON Body Supply**: Unlike web browsers that rely on cookies, native mobile apps store the rotatable `refreshToken` directly in encrypted storage (`expo-secure-store` / `storage.ts`) from the login JSON response (`data.refreshToken`).
- **Automatic Background Rotation**: When the 15-minute access token expires, `token.service.ts` supplies the token directly in the JSON body (`POST /api/v1/driver/refresh` with `{ "refreshToken": "..." }`), receives rotated tokens, and securely persists the new refresh token.
- **Web Browser Fallback**: When running in Web Browser Mode (`npm run web`), the app also benefits from the backend's `driver_refreshToken` `HttpOnly` cookie for automatic cookie-based rotation.

---

## 9. Mobile Device Networking & Troubleshooting

### 1. "Network Error" on Physical Phone
- Verify your phone and computer are on the **exact same Wi-Fi network**.
- Verify your computer's firewall is not blocking incoming connections on port `5000`.
- Update `EXPO_PUBLIC_API_BASE_URL` in `driver-app/.env` with your PC's LAN IP address:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LOCAL_IP>:5000/api/v1
  ```

### 2. Android Emulator Connection
- When using Android Studio's default emulator, `10.0.2.2` represents the host computer:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:5000/api/v1
  ```

### 3. Push Notifications in Expo Go (SDK 57)
- Remote push notifications using `expo-notifications` on Android require a standalone or development build since Expo SDK 53.
- In Expo Go, local notifications and in-app updates function normally. For full remote FCM push notifications, run a development build via `npx expo run:android`.

---

## 10. Phase 1 Scope & Operational Constraints

In accordance with the verified HireD Phase 1 PRD:
- **Direct Trip Assignment**: Drivers do not have an accept/reject gate for assigned trips; dispatches are assigned directly by Administrators.
- **Display-Only Wallet**: The mobile wallet displays earnings and ledger transactions; in-app payment withdrawals or transfers are handled offline through bank payroll settlements outside the app.
- **OTP Delivery Verification**: Trips are completed only when the driver enters the client's 6-digit completion OTP alongside an arrival selfie.

---

## 11. Related Documentation

- 📖 **[Root Documentation](../README.md)**: System overview, architecture, and onboarding.
- 📖 **[Backend API Server Documentation](../backend/README.md)**: REST API routes and database schema.
- 📖 **[Admin Portal Documentation](../admin-portal/README.md)**: Fleet dispatch and KYC review portal.
- 📖 **[B2B Company Portal Documentation](../b2b-portal/README.md)**: Corporate transport booking portal.
- 📖 **[Roles & Permissions Guide](../docs/roles-and-permissions.md)**: RBAC architecture and data isolation rules.
