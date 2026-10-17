# HireD Architecture & System Design

This document details the software architecture, NestJS modular monolith backend design, frontend folder structures, layer boundaries, and API response message handling rules for the HireD Transportation Management System (TMS).

---

## 🔗 Documentation Links

- [Root Project README](../README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/README.md))
- [Backend NestJS API README](../backend/README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/README.md))
- [Database Schema Documentation](../docs/database.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/database.md))
- [Entity-Relationship (ER) Diagram](../docs/er-diagram.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/er-diagram.md))
- [Naming Conventions Document](../docs/naming-conventions.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/naming-conventions.md))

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

## 2. Modular Monolith Backend Architecture (NestJS)

The backend repository (`backend/`) is structured as a **Modular Monolith** using **NestJS**. Every business domain resides in an isolated NestJS module inside `backend/src/modules/`.

```text
backend/src/
├── main.ts                             # NestJS application bootstrap & global pipe config
├── app.module.ts                       # Root application module
├── config/                             # Database pool config, JWT config, environment validation
├── shared/                             # Shared middleware, guards, filters, interceptors, constants
│   ├── constants/                      # Centralized Message Variable definitions
│   │   └── messages.ts                 # MESSAGES & ERROR_CODES variables
│   ├── database/                       # PostgreSQL pool configuration, migrations & seeders
│   ├── filters/                        # Global NestJS Exception Filters (HttpExceptionFilter)
│   ├── interceptors/                   # Global NestJS Response Interceptors (TransformInterceptor)
│   ├── guards/                         # JwtAuthGuard, RolesGuard (RBAC)
│   └── utils/                          # Password hashing, token generators, OTP helpers
└── modules/                            # NestJS Feature Modules (@Module)
    ├── auth/                           # AuthModule (Login, JWT, Refresh Token Rotation, Registration)
    ├── users/                          # UsersModule (User profiles & company linkage)
    ├── companies/                      # CompaniesModule (B2B Partner config, documents & revenue splits)
    ├── otps/                           # OtpsModule (OTP generation, attempt tracking & verification)
    ├── orders/                         # OrdersModule (Order intake, accept/reject & cancellation workflows)
    ├── trips/                          # TripsModule (Trip lifecycle, immutable snapshots & OTP close verification)
    ├── drivers/                        # DriversModule (Driver onboarding, full KYC review & document verification)
    ├── expenses/                       # ExpensesModule (Trip expense logging)
    ├── payroll/                        # PayrollModule (Atomic driver payout calculations)
    ├── wallet/                         # WalletModule (Driver wallet balances & transactions)
    ├── invoices/                       # InvoicesModule (Monthly statement & 2-person sign-off)
    ├── reports/                        # ReportsModule (Admin analytics & metrics)
    ├── geo/                            # GeoModule (Indian Postal PIN code lookup, caching & reverse geocoding)
    ├── settings/                       # SettingsModule (Global system config & driver OTP bypass mode)
    └── health/                         # HealthModule (Service health & readiness checks)
```

### Module Layering Structure (NestJS Standards)
Each NestJS feature module follows standard dependency injection layering:
- `*.module.ts`: `@Module()` decorator declaring controllers, providers, and imports.
- `*.controller.ts`: `@Controller()` mapping HTTP routes (`@Get`, `@Post`, `@Put`, `@Delete`), receiving DTO bodies, and invoking services.
- `*.service.ts`: `@Injectable()` domain business logic, atomic SQL transactions, and exception throwing.
- `*.repository.ts`: SQL query execution and database abstraction layer.
- `dto/*.dto.ts`: Request payload Data Transfer Objects with `class-validator` decorators.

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
    ├── services/           # REST API client integration
    ├── types/              # Domain interfaces & TypeScript definitions
    └── utils/              # Formatters (currency, date, status helpers)
```

---

### 3.2 Driver Mobile App Architecture (`driver-app/`)

The Driver App is built using **React Native + Expo**, structured around navigation stacks, native device hardware integrations (Camera, Location, Secure Storage), and offline-ready mobile workflows.

```text
driver-app/
├── assets/                 # App icons, splash screens, custom fonts
├── src/
    ├── constants/          # App constants (Colors, Theme, Config, API_ENDPOINTS)
    ├── navigation/         # React Navigation stack setup
    ├── screens/            # Mobile Screen Views (auth, onboarding, home, trips, expenses, wallet)
    ├── components/         # Mobile UI components & camera overlays
    ├── services/           # Native device & API services (SecureStore, Camera, Location)
    ├── store/              # Mobile State Management (AuthContext, TripContext, WalletContext)
    ├── hooks/              # Custom mobile hooks
    ├── types/              # TypeScript definitions
    └── utils/              # Helper utilities
```

---

## 4. Core Business Workflows

### 4.1 Trip Close & Atomic Driver Payout Transaction
When a driver submits the closing 6-digit OTP code:

```
[Driver App] -> POST /api/v1/trips/:id/close { otp: "123456" }
    |
    v
[TripsController] -> Validate OTP matching trip.close_otp & status == 'ongoing'
    |
    v
[TripsService (NestJS DB Transaction)]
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
[Response] 200 OK -> Wallet updated instantly with message variable response
```

### 4.2 Two-Person Invoice Verification Workflow
For month-end B2B company statements:
1. **Creation**: Admin 1 generates a monthly statement (`POST /api/v1/invoices/generate`). Status becomes `draft`.
2. **First Verification**: Admin 1 approves the statement (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 1). Status remains `pending_second_verification`.
3. **Second Verification**: Admin 2 (must be a different user ID from Admin 1) approves (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 2). Status transitions to `verified` / `published`.
4. **Partner Access**: The B2B Partner can now view and download the statement in the B2B Portal.

### 4.3 Order-to-Trip Dynamic Lifecycle & Execution Workflow

The end-to-end operational dispatching and trip execution follows a lean, non-blocking pipeline:

```text
Order Created (B2B Partner / Admin) [orders: 'received']
    |
    v
Order Accepted (POST /orders/:id/accept)
    |--> Order transitions to 'accepted'
    |--> Automatically generates Trip record
    |      * If driver_id provided: status = 'assigned'
    |      * If driver_id omitted: status = 'unassigned' (enters dynamic dispatch pool)
    |
    v
Dynamic Driver Assignment & Reassignment (PATCH /trips/:id/assign)
    |--> Admin assigns available driver or reassigns at any time before trip completion
    |
    v
Driver Direct Visibility (Driver Mobile App: GET /trips or GET /driver/trips)
    |--> No driver accept/reject barrier; trip surfaces directly in "Active Dispatch"
    |
    v
Trip Start with Biometric Selfie (POST /trips/:id/start)
    |--> Submits start_selfie_url, records start_time, transitions status to 'ongoing'
    |
    v
Operational Expenses Logging (/expenses)
    |--> Driver logs tolls, parking, or fuel receipts tied to trip_id
    |
    v
Trip Completion via OTP & Closure Selfie (POST /trips/:id/close)
    |--> Customer provides 6-digit closing OTP verified via OtpsService
    |--> Driver captures closure_selfie_url
    |--> Status transitions to 'completed', triggering atomic driver payout (Section 4.1)
```

---

## 5. Centralized Success & Error Message Handling (Variable-Based Strategy)

### Rule & Architecture Standard
**Success and error message strings must NEVER be hardcoded as raw literals inside controllers or services.**

All messages are stored in strongly-typed constant variables in [`backend/src/shared/constants/messages.ts`](../backend/src/shared/constants/messages.ts) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/src/shared/constants/messages.ts)). Developers **only call/reference variable names**.

### Message Variable Definition Structure
Messages are grouped logically into namespaces (`AUTH`, `USERS`, `COMPANIES`, `DRIVERS`, `ORDERS`, `TRIPS`, `WALLET`, `INVOICES`, `VALIDATION`):

```typescript
export const ERROR_CODES = {
  INVALID_OTP: 'INVALID_OTP',
  SAME_ADMIN_VERIFICATION_DENIED: 'SAME_ADMIN_VERIFICATION_DENIED',
} as const;

export const MESSAGES = {
  TRIPS: {
    CLOSED_SUCCESSFULLY: 'Trip closed successfully with 6-digit OTP verification.',
    INVALID_OTP: 'The closing OTP provided does not match the active trip close code.',
  },
  INVOICES: {
    SAME_ADMIN_VERIFICATION_DENIED: 'Second verification must be performed by a different admin user.',
  }
} as const;
```

### Code Implementation Pattern

```typescript
// NestJS Service Method using message variables only
@Injectable()
export class TripsService {
  async closeTrip(tripId: number, otp: string) {
    const trip = await this.tripsRepo.findById(tripId);

    if (trip.close_otp !== otp) {
      // Calling variable reference only!
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_OTP,
        message: MESSAGES.TRIPS.INVALID_OTP,
      });
    }

    // Execute atomic completion...
    return {
      message: MESSAGES.TRIPS.CLOSED_SUCCESSFULLY,
      tripId,
    };
  }
}
```

---

## 6. Standard API Response Envelopes

All API endpoints return JSON conforming to standard envelope formats.

### Success Response Envelope:
```json
{
  "success": true,
  "data": { ... },
  "message": "Trip closed successfully with 6-digit OTP verification."
}
```

### Error Response Envelope:
```json
{
  "success": false,
  "error": {
    "code": "INVALID_OTP",
    "message": "The closing OTP provided does not match the active trip close code."
  }
}
```
