# 🏗️ HireD Architecture & System Design Specification

This document details the software architecture, NestJS modular monolith backend design, frontend folder structures, layer boundaries, and API response message handling rules for the **HireD Transportation Management System (TMS)**.

---

## 🔗 Documentation Links

- [Root Project README](../README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/README.md))
- [Backend NestJS API README](../backend/README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/README.md))
- [Database Schema Documentation](database.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/database.md))
- [Entity-Relationship (ER) Diagram](er-diagram.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/er-diagram.md))
- [Naming Conventions Document](naming-conventions.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/naming-conventions.md))
- [RESTful API Documentation](api-documentation.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/api-documentation.md))

---

## 1. System Overview

HireD is composed of four distinct application surfaces working over a single central SQL database (PostgreSQL):

```text
┌─────────────────────────┐      ┌─────────────────────────┐      ┌─────────────────────────┐
│     Admin Web Portal    │      │    B2B Partner Portal   │      │    Driver Mobile App    │
│  React 19 + Vite 8 + CSS│      │  React 19 + Vite 8 + CSS│      │ React Native + Expo 57  │
│       (Port 5173)       │      │       (Port 5174)       │      │       (Port 8081)       │
└────────────┬────────────┘      └────────────┬────────────┘      └────────────┬────────────┘
             │                                │                                │
             └────────────────────────────────┼────────────────────────────────┘
                                              │ REST API (JSON / Bearer JWT)
                                              ▼
                             ┌───────────────────────────────────┐
                             │      HireD Backend API Monolith   │
                             │       (NestJS 10 + TypeScript)    │
                             │              Port 5000            │
                             └─────────────────┬─────────────────┘
                                               │ SQL Pool (pg)
                                               ▼
                             ┌───────────────────────────────────┐
                             │       PostgreSQL 14+ Database     │
                             │       (Neon Serverless / Local)   │
                             │      + In-Memory SQL Fallback     │
                             └───────────────────────────────────┘
```

---

## 2. Modular Monolith Backend Architecture (NestJS)

The backend repository (`backend/`) is structured as a **Modular Monolith** using **NestJS 10**. Every business domain resides in an isolated NestJS module inside `backend/src/modules/`:

```text
backend/src/
├── main.ts                             # NestJS application bootstrap & global pipe config
├── app.module.ts                       # Root application module registering domain modules
├── config/                             # App, database pool, JWT & mailer configs
├── shared/                             # Cross-cutting infrastructure
│   ├── constants/                      # Centralized Message & Route constants (messages.ts)
│   ├── database/                       # PostgreSQL pool, 16 SQL migrations & seeders
│   │   ├── migrations/                 # Incremental schema scripts (001 - 016)
│   │   ├── seeders/                    # Initial demo seeder (seed.ts)
│   │   └── pool.ts                     # pg Pool with automated in-memory fallback
│   ├── filters/                        # Global HttpExceptionFilter
│   ├── interceptors/                   # Global TransformInterceptor (uniform JSON envelope)
│   ├── guards/                         # JwtAuthGuard, RolesGuard (RBAC)
│   ├── mail/                           # Nodemailer SMTP email service
│   ├── storage/                        # Cloudflare R2 / AWS S3 presigned URL service
│   └── utils/                          # Password hashing, token generators, reference codes
└── modules/                            # 15 Domain Feature Modules
    ├── auth/                           # IAM (Login, JWT, Refresh Token Rotation, Registration)
    ├── users/                          # User profiles & company linkage
    ├── companies/                      # B2B Partner config, compliance documents & split ratios
    ├── otps/                           # Dynamic OTP generation, verification & rate throttling
    ├── orders/                         # Order intake, accept/reject & cancellation workflows
    ├── trips/                          # Trip lifecycle, immutable snapshots & OTP verification
    ├── drivers/                        # Driver onboarding, 5-step KYC review & availability
    ├── expenses/                       # Operational trip expenses (toll, parking, fuel)
    ├── payroll/                        # Driver payout calculations & settlement records
    ├── wallet/                         # Driver digital wallet balances & ledger transactions
    ├── invoices/                       # Monthly statement consolidation & dual-admin sign-off
    ├── reports/                        # Admin analytics & executive fleet metrics
    ├── geo/                            # Indian Postal PIN code cache & Places autocomplete proxy
    ├── settings/                       # Dynamic driver OTP bypass toggle & platform config
    └── health/                         # Service health check & diagnostics endpoint
```

### Module Layering Structure (NestJS Standards)
Each NestJS feature module adheres to strict architectural layering:
- `*.module.ts`: `@Module()` declaring controllers, providers, and imports.
- `*.controller.ts`: `@Controller()` mapping HTTP routes, validating DTO request bodies, and orchestrating responses.
- `*.service.ts`: `@Injectable()` domain business logic, atomic SQL transactions, and domain exception throwing.
- `*.repository.ts`: SQL query execution and database abstraction layer using parameterized queries.
- `routes/*.routes.ts`: Centralized route path constants.
- `validation/*.dto.ts`: Request payload Data Transfer Objects with `class-validator` decorators.

---

## 3. Frontend Applications Architecture & Folder Structures

### 3.1 Web Portals Architecture (`admin-portal/` & `b2b-portal/`)

Both web platforms utilize a clean feature-sliced architecture built with **React 19**, **Vite 8**, and **TypeScript**:

```text
admin-portal/ (or b2b-portal/)
└── src/
    ├── assets/             # Branding assets, icons, global design tokens
    ├── components/         # Shared & atomic UI components
    │   ├── common/         # Buttons, Input fields, Badges, Modals, Pagination
    │   ├── layout/         # Shell layout, Sidebar navigation, Header
    │   └── ui/             # Core design system primitives
    ├── features/           # Domain feature slices
    │   ├── auth/           # Login, Session store, Password reset
    │   ├── companies/      # B2B partner management, document review, split ratios
    │   ├── drivers/        # Driver directory, KYC inspection queue & dossier modal
    │   ├── orders/         # Order creation wizard, orders table, detail modal
    │   ├── trips/          # Active trip monitoring, photo verification, milestone logs
    │   ├── invoices/       # Monthly corporate billing & dual-admin verification
    │   └── settings/       # Driver OTP bypass toggles & demo OTP settings
    ├── routes/             # Route registry (`routes.tsx`) with protected role-based guards
    ├── services/           # Centralized HTTP API client (`apiClient.ts` / `api.ts`)
    ├── types/              # Domain interfaces & TypeScript definitions
    └── utils/              # Formatters (currency, date, status helpers)
```

### 3.2 Driver Mobile App Architecture (`driver-app/`)

The Driver App is built using **React Native 0.86** and **Expo SDK 57**, structured around Expo Router file-system navigation:

```text
driver-app/
├── app/                    # Expo Router Navigation
│   ├── (auth)/             # Authentication group (login, phone signup, OTP verify)
│   ├── (main)/             # Protected tab layout
│   │   ├── _layout.tsx     # Bottom tab bar (Home, Trips, Calendar, Wallet, Profile)
│   │   ├── index.tsx       # Shift duty dashboard
│   │   ├── trips.tsx       # Assigned & ongoing dispatches
│   │   ├── calendar.tsx    # Monthly driver availability calendar
│   │   ├── wallet.tsx      # Digital wallet balance & transactions
│   │   └── profile.tsx     # Driver profile & KYC compliance status
│   ├── trip/[id].tsx       # Trip detail view (milestones, route, selfies, OTP modal)
│   └── _layout.tsx         # Root stack router with theme provider & notification listeners
└── src/
    ├── components/         # Mobile UI components & camera overlays
    ├── constants/          # Theme palettes, typography tokens, endpoint configs
    ├── hooks/              # Custom mobile hooks (useTheme, useDuty)
    ├── services/           # Network & device APIs (SecureStore, Camera, Push notifications)
    ├── store/              # Zustand state stores (auth.store, duty.store)
    └── types/              # Domain TypeScript interfaces
```

---

## 4. Core Business Workflows

### 4.1 Trip Close & Atomic Driver Payout Transaction
When a driver submits the closing 6-digit OTP code (`POST /api/v1/trips/:id/close`):

```text
[Driver App] ──► POST /api/v1/trips/:id/close { otp: "123456" }
                       │
                       ▼
[TripsController] ──► Validate OTP matching trip.closing_otp & status == 'ongoing'
                       │
                       ▼
[TripsService (NestJS SQL Transaction)]
   ├── 1. Lock trip row & update status to 'completed', set end_time = NOW()
   ├── 2. Fetch snapshotted company payout rate (driver_share_percent, e.g. 30.00%)
   ├── 3. Calculate:
   │         driver_amount = trip_amount * (driver_share_percent / 100)
   │         company_amount = trip_amount - driver_amount
   ├── 4. Insert into `payroll_records` (applied_rate = 30.00%, payout_status = 'credited')
   ├── 5. Lock driver's wallet & increment balance += driver_amount
   └── 6. Insert into `wallet_transactions` (type = 'credit', amount = driver_amount)
                       │
                       ▼
[Response] 200 OK ──► Wallet updated instantly with message variable response
```

### 4.2 Two-Person Invoice Verification Workflow
For month-end B2B company statements:
1. **Creation**: Admin 1 consolidates closed trips for a billing month (`POST /api/v1/invoices/consolidate`). Status becomes `draft`.
2. **First Verification**: Admin 1 approves the statement (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 1). Status transitions to `pending_verification`.
3. **Second Verification**: Admin 2 (must have a distinct user ID from Admin 1) approves (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 2). Status transitions to `verified`.
4. **Publishing**: Finance Admin publishes the verified statement (`POST /api/v1/invoices/:id/publish`). Status transitions to `published`.
5. **Partner Access**: The B2B Partner can now view and download the statement in the B2B Portal.

---

## 5. Centralized Success & Error Message Handling

**Success and error message strings must NEVER be hardcoded as raw literals inside controllers or services.**

All messages are stored in strongly-typed constant variables in `backend/src/shared/constants/messages.ts`:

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
  },
} as const;
```

---

## 6. Standard API Response Envelopes

All API endpoints return JSON conforming to standard envelope formats:

### Success Response Envelope:
```json
{
  "success": true,
  "message": "Trip closed successfully with 6-digit OTP verification.",
  "data": {
    "trip_id": 101,
    "status": "completed",
    "driver_share_amount": 1500.00
  }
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
