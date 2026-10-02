# HireD Architecture & System Design

This document details the software architecture, modular monolith design, layer boundaries, and API conventions for the HireD Transportation Management System.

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
Each module should ideally contain its own:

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

## 3. Core Business Workflows

### 3.1 Trip Close & Atomic Driver Payout Transaction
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

### 3.2 Two-Person Invoice Verification Workflow
For month-end B2B company statements:
1. **Creation**: Admin 1 generates a monthly statement (`POST /api/v1/invoices/generate`). Status becomes `draft`.
2. **First Verification**: Admin 1 approves the statement (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 1). Status remains `pending_second_verification`.
3. **Second Verification**: Admin 2 (must be a different user ID from Admin 1) approves (`POST /api/v1/invoices/:id/verify`). Record created in `statement_verifications` (Verifier 2). Status transitions to `verified` / `published`.
4. **Partner Access**: The B2B Partner can now view and download the statement in the B2B Portal.

---

## 4. Standard Response Contracts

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
