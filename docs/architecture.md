# HireD Architecture & System Design

This document details the software architecture, modular monolith backend design, frontend folder structures, layer boundaries, and API conventions for the HireD Transportation Management System.

---

## 1. System Overview

HireD is composed of four distinct application surfaces working over a single central SQL database (PostgreSQL):

```
+-------------------+      +-------------------+      +-------------------+
|  Admin Web Portal |      | B2B Partner Portal|      |  Driver Mobile App|
|   (React / Vite)  |      |   (React / Vite)  |      |   (React Native)  |
+---------+---------+      +---------+---------+      +---------+---------+
          |                          |                          |
          +--------------------------+--------------------------+
                                     | REST API (JSON / JWT)
                                     v
                  +--------------------------------------+
                  |      Backend Modular Monolith        |
                  |          (NestJS + TypeScript)       |
                  +------------------+-------------------+
                                     | SQL Pool
                                     v
                  +--------------------------------------+
                  |        PostgreSQL Database           |
                  +--------------------------------------+
```

---

## 2. Modular Monolith Backend Architecture

The backend repository (`backend/`) is structured as a **Modular Monolith**. Every business domain resides in an isolated module inside `backend/src/modules/`.

```text
backend/src/
├── config/             # Database connection, env vars, JWT secrets
├── shared/             # Shared middleware, errors, DB client, utils
│   ├── database/       # Pool configuration, migrations & seeders
│   ├── middleware/     # Auth, RBAC, Request Logger, Error Handler
│   ├── utils/          # Token helpers, response formatters, OTP generator
│   └── errors/         # Custom HTTP error classes
├── modules/
│   ├── auth/           # Login, JWT issuing, password hashing
│   ├── users/          # User profile operations & password reset
│   ├── companies/      # B2B Company management & revenue split config
│   ├── orders/         # Order intake, inbox, accept/reject workflows
│   ├── trips/          # Trip lifecycle, driver assignment, OTP validation
│   ├── drivers/        # Driver onboarding, documents, availability
│   ├── expenses/       # Trip expense logging
│   ├── payroll/        # Atomic driver payout & payroll calculations
│   ├── wallet/         # Wallet balance & transaction log management
│   ├── invoices/       # Monthly statement consolidation & 2-person verification
│   └── reports/        # Admin analytics and metrics aggregation
├── routes/             # Root-level route registration
├── app.ts              # NestJS application configuration
└── server.ts           # HTTP Server bootstrap
```

### Module Structure
Each business module follows standard layering:
- `routes.ts`: Maps HTTP routes to controller methods and applies auth middlewares.
- `controller.ts`: Handles HTTP request parameters, body, and status responses.
- `service.ts`: Implements domain business logic and atomic transactions.
- `repository.ts`: SQL queries & database interaction abstraction.

### Module Independence
Each module contains its own isolated layers:

```text
module/
├── controller/
├── service/
├── repository/
├── model/
├── routes/
├── validation/
└── types/
```

---

## 3. Frontend Applications Architecture & Folder Structures

The frontend services consist of two web management platforms (**Admin Portal** & **B2B Partner Portal**) and a mobile application (**Driver Mobile App**).

### 3.1 Web Portals Architecture (`admin-portal/` & `b2b-portal/`)

Both web platforms utilize a unified React + Vite + TypeScript architecture organized by feature domains.

```text
admin-portal/ (or b2b-portal/)
└── src/
    ├── assets/             # Branding assets, icons, global styles
    ├── components/         # Shared & atomic UI components
    │   ├── common/         # Buttons, Input fields, Modals, DataTables, Badges
    │   ├── layout/         # Header, Navigation Sidebar, PageContainer
    │   └── ui/             # Core design system primitives
    ├── features/           # Domain feature components & views
    │   ├── orders/         # OrdersInbox, CreateOrderForm, OrderDetailModal
    │   ├── trips/          # TripTrackingTable, ReassignDriverModal
    │   ├── drivers/        # DriverDirectory, DocumentReviewModal (Admin)
    │   ├── billing/        # InvoiceVerification, MonthlyStatementViewer
    │   └── reports/        # AnalyticsDashboard, ExportButtons
    ├── context/            # React Contexts (AuthContext, ThemeContext)
    ├── hooks/              # Custom React hooks (useAuth, useOrders, useTrips)
    ├── pages/              # Top-level view routes
    │   ├── DashboardPage.tsx
    │   ├── OrdersPage.tsx
    │   ├── TripsPage.tsx
    │   ├── InvoicesPage.tsx
    │   └── LoginPage.tsx
    ├── services/           # REST API client integration
    │   ├── api.ts          # Axios instance with auth interceptors
    │   ├── auth.service.ts
    │   ├── orders.service.ts
    │   └── trips.service.ts
    ├── types/              # Domain interfaces & TypeScript definitions
    ├── utils/              # Formatters (currency, date, status helpers)
    ├── App.tsx             # Root router & application contexts
    └── main.tsx            # DOM mounting entry point
```

---

### 3.2 Driver Mobile App Architecture (`driver-app/`) — Mobile-Optimized Pattern

The Driver App is built using **React Native + Expo**. Unlike web portals, the mobile app is structured around **navigation stacks, device hardware integrations (Camera, Location, Secure Storage), and offline-ready mobile workflows**.

#### Recommended Mobile Folder Structure:

```text
driver-app/
├── assets/                 # App icons, splash screens, custom fonts, audio/vibration clips
├── src/
    ├── constants/          # App constants (Colors, Theme, Config, API_ENDPOINTS)
    ├── navigation/         # React Navigation setup
    │   ├── AppNavigator.tsx       # Root Navigation Container
    │   ├── AuthNavigator.tsx      # Login & Register Stack
    │   ├── MainTabNavigator.tsx   # Bottom Tab Navigator (Home, Trips, Expenses, Wallet)
    │   └── types.ts               # Navigation prop & screen param list types
    ├── screens/            # Mobile Screen Views (grouped by navigation flow)
    │   ├── auth/           # LoginScreen, PasswordResetScreen
    │   ├── onboarding/     # DocumentUploadScreen, IdentityCheckScreen
    │   ├── home/           # DriverHomeScreen, AvailabilityToggleModal
    │   ├── trips/          # AssignedTripsScreen, ActiveTripScreen, SelfieUploadModal, CloseTripOTPModal
    │   ├── expenses/       # AddExpenseScreen, ExpenseHistoryScreen
    │   └── wallet/         # WalletOverviewScreen, TransactionHistoryScreen
    ├── components/         # Mobile-optimized UI components
    │   ├── ui/             # Card, Badge, CustomButton, InputField, ScreenWrapper
    │   ├── camera/         # CameraPreview, SelfieScannerModal, DocumentCameraOverlay
    │   └── trip/           # TripCard, OTPInputGrid, ExpenseItemRow, WalletBalanceCard
    ├── services/           # Native device & API services
    │   ├── api/            # Axios API client with Bearer token injection
    │   ├── storage/        # Expo SecureStore wrapper for persistent encrypted tokens
    │   ├── camera/         # Expo Camera & ImagePicker photo compression services
    │   └── location/       # Expo Location GPS background/foreground tracking service
    ├── store/ (or context/)# Mobile State Management
    │   ├── AuthContext.tsx # Driver authentication & session state
    │   ├── TripContext.tsx # Current active trip state & OTP validation state
    │   └── WalletContext.tsx # Real-time wallet balance & payout credits state
    ├── hooks/              # Custom mobile hooks
    │   ├── useDriverAuth.ts
    │   ├── useActiveTrip.ts
    │   ├── useCameraPermissions.ts
    │   └── useLocationTracking.ts
    ├── types/              # TypeScript definitions (Driver, Trip, Expense, Wallet, API Envelopes)
    └── utils/              # Helper utilities (image compressor, currency formatter, date parser)
├── App.tsx                 # Expo entry point, font loader, & root context providers
├── app.json                # Expo config (permissions for Camera, Location, Storage)
└── package.json
```

#### Why This Mobile Architecture is Optimal for Drivers:

1. **Separation of Navigation (`navigation/`) and Screens (`screens/`)**: Cleanly decouples React Navigation stack declarations from screen rendering components, allowing typed navigation parameters.
2. **Native Device Services (`services/storage/`, `services/camera/`, `services/location/`)**: Encapsulates Expo native APIs (`expo-secure-store`, `expo-camera`, `expo-location`) into dedicated service modules so components remain pure UI renderers.
3. **Dedicated Camera Component Overlay (`components/camera/`)**: Provides purpose-built overlays for driver selfie identity checks and document scanning (License/Aadhaar/PAN/PCC).
4. **Focused Mobile State (`store/` / `context/`)**: Isolates instant trip status updates (e.g. `ongoing` -> `completed` on OTP entry) and real-time wallet credits without unnecessary web DOM overhead.

---

## 4. Core Business Workflows

### 4.1 Trip Close & Atomic Driver Payout Transaction
When a driver submits the closing 6-digit OTP code:

```
[Driver App] -> POST /api/v1/trips/:id/close { otp: "123456" }
    |
    v
[Trips Controller] -> Validate OTP matching trip.close_otp & status == 'ongoing'
    |
    v
[Trips Service (DB Transaction)]
    |--> 1. Lock trip row & update status to 'completed', set end_time = NOW()
    |--> 2. Fetch Company payout rate (driver_share_percent, e.g., 30.00%)
    |--> 3. Calculate:
    |           driver_amount = trip_amount * (driver_share_percent / 100)
    |           company_amount = trip_amount - driver_amount
    |--> 4. Insert into `payroll_records` (applied_rate = 30.00%, status = 'credited')
    |--> 5. Fetch/Lock Driver Wallet & Update balance += driver_amount
    |--> 6. Insert into `wallet_transactions` (type = 'credit', amount = driver_amount)
    |
    v
[Response] 200 OK -> Wallet updated instantly
```

### 4.2 Two-Person Invoice Verification Workflow
For month-end B2B company statements:
1. **Creation**: Admin 1 generates a monthly statement (`POST /api/v1/invoices/generate`). Status becomes `draft`.
2. **First Verification**: Admin 1 approves the statement (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 1). Status remains `pending_second_verification`.
3. **Second Verification**: Admin 2 (must be a different user ID from Admin 1) approves (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 2). Status transitions to `verified` / `published`.
4. **Partner Access**: The B2B Partner can now view and download the statement in the B2B Portal.

---

## 5. Standard Response Contracts

All API endpoints return JSON conforming to standard envelope formats.

### Success Response Envelope:
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### Error Response Envelope:
```json
{
  "success": false,
  "error": {
    "code": "INVALID_OTP",
    "message": "The OTP provided does not match the active trip close code."
  }
}
```
