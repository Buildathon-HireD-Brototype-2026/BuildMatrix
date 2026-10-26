# 🏷️ HireD Architectural Naming Conventions & Code Standards

This document establishes the standardized naming conventions across the backend, database schema, web portals, mobile application, and REST API endpoints for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Universal Standards Summary Matrix](#1-universal-standards-summary-matrix)
- [2. File & Directory Naming Conventions](#2-file--directory-naming-conventions)
- [3. TypeScript & JavaScript Source Code Standards](#3-typescript--javascript-source-code-standards)
- [4. Database Schema Standards (PostgreSQL)](#4-database-schema-standards-postgresql)
- [5. RESTful API Endpoint Standards](#5-restful-api-endpoint-standards)
- [6. Variable-Based Message & Error Code Constants](#6-variable-based-message--error-code-constants)
- [7. Related Documentation](#7-related-documentation)

---

## 1. Universal Standards Summary Matrix

| Domain | Case Convention | Example | Description |
|---|---|---|---|
| **Directories** | `kebab-case` | `admin-portal/`, `b2b-portal/`, `driver-app/` | Lowercase words separated by hyphens. |
| **Backend Feature Modules** | `kebab-case` / singular | `src/modules/orders/`, `src/modules/trips/` | Domain modules in NestJS. |
| **TypeScript Interfaces & Types** | `PascalCase` | `TripRecord`, `CreateOrderDto`, `DriverProfile` | Clear domain entity names without Hungarian notation. |
| **TypeScript Classes** | `PascalCase` | `TripsService`, `OrdersController`, `DatabasePool` | Services, controllers, and utilities. |
| **Variables, Functions & Methods** | `camelCase` | `calculateDriverShare()`, `tripAmount`, `verifyOtp()` | Descriptive verbs and noun phrases. |
| **Constants & Enums** | `UPPER_SNAKE_CASE` | `DEFAULT_PORT`, `MAX_OTP_ATTEMPTS`, `JWT_EXPIRES_IN` | Global compile-time constants. |
| **Database Tables** | `snake_case` (Plural) | `companies`, `orders`, `trips`, `monthly_statements` | Relational tables and collections. |
| **Database Columns** | `snake_case` | `company_id`, `driver_share_percent`, `created_at` | Primary, foreign, and data columns. |
| **Primary Keys** | `id` | `id SERIAL PRIMARY KEY` | Uniform internal numeric surrogate identifier. |
| **Foreign Keys** | `<singular_parent>_id` | `company_id`, `driver_id`, `order_id`, `trip_id` | Singular parent name with `_id` suffix. |
| **Public Reference Codes** | `UPPER_CASE-ALPHANUMERIC` | `ORD-9K2M4X`, `TRP-7B3P1Q` | Unguessable customer-facing identifiers. |
| **REST API Routes** | `kebab-case` (Plural) | `/api/v1/driver-documents`, `/api/v1/auth-settings` | Versioned RESTful resources. |
| **React Components** | `PascalCase` | `OrdersInbox.tsx`, `KycReviewModal.tsx` | UI components and layout shells. |

---

## 2. File & Directory Naming Conventions

### 2.1 Backend Modules (`backend/src/modules/<feature>/`)
Every domain feature module follows consistent file naming suffixes:
- Controller: `<feature>.controller.ts` (e.g. `orders.controller.ts`)
- Service: `<feature>.service.ts` (e.g. `orders.service.ts`)
- Repository: `<feature>.repository.ts` (e.g. `orders.repository.ts`)
- Module Definition: `<feature>.module.ts` (e.g. `orders.module.ts`)
- Route Constants: `<feature>.routes.ts` (e.g. `orders.routes.ts`)
- Data Transfer Objects: `<feature>.dto.ts` (e.g. `orders.dto.ts`)
- Unit Spec: `<feature>.service.spec.ts` (e.g. `orders.service.spec.ts`)
- E2E Spec: `<feature>.e2e-spec.ts` (e.g. `company-orders.e2e-spec.ts`)

### 2.2 Frontend Applications (`admin-portal/`, `b2b-portal/`, `driver-app/`)
- UI Components: `<ComponentName>.tsx` (e.g. `Sidebar.tsx`, `TripCard.tsx`)
- Custom Hooks: `use<HookName>.ts` (e.g. `useAuth.ts`, `useTheme.ts`)
- Context Providers: `<Feature>Context.tsx` (e.g. `AuthContext.tsx`)
- Global Stylesheets: `<name>.css` (e.g. `portal.css`, `theme.css`)
- State Stores: `<domain>.store.ts` (e.g. `auth.store.ts`, `duty.store.ts`)

---

## 3. TypeScript & JavaScript Source Code Standards

1. **Explicit Return Types**: All exported service methods and controller actions should declare explicit return types or DTO responses.
2. **Strict Null Checks**: Avoid implicit `any`. Use optional chaining (`?.`) and nullish coalescing (`??`) instead of loose falsy checks.
3. **No Magic Literals**: Strings and magic numbers must be extracted into strongly typed constants.

---

## 4. Database Schema Standards (PostgreSQL)

1. **Table Names**: Lowercase plural nouns using `snake_case` (e.g., `payroll_records`, `wallet_transactions`).
2. **Timestamp Columns**: Always name creation and modification timestamps `created_at` and `updated_at` with default `CURRENT_TIMESTAMP`.
3. **Monetary Precision**: All monetary values are defined as `DECIMAL(10,2)` or `DECIMAL(12,2)` (never floating point `REAL` or `DOUBLE PRECISION`).
4. **Percentage Precision**: Percentages are stored as `DECIMAL(5,2)` (e.g. `30.00` represents 30.00%).
5. **Status Fields**: Standardized lowercase strings:
   - Companies: `active`, `suspended`, `inactive`, `under_review`, `blocked`
   - Drivers: `active`, `pending`, `under_review`, `blocked`, `rejected`
   - Orders: `received`, `accepted`, `rejected`, `cancelled`
   - Trips: `unassigned`, `assigned`, `ongoing`, `completed`, `cancelled`
   - Invoices/Statements: `draft`, `pending_verification`, `verified`, `published` (with legacy compatibility for `pending_second_verification`, `sent`)

---

## 5. RESTful API Endpoint Standards

All endpoints follow RESTful conventions under the `/api/v1` namespace:

1. **Plural Nouns**: Resource endpoints use plural nouns (`/api/v1/orders`, `/api/v1/trips`, `/api/v1/companies`).
2. **HTTP Verbs**:
   - `GET`: Safe, idempotent resource retrieval.
   - `POST`: Resource creation or state machine transition actions.
   - `PATCH`: Partial resource updates.
   - `DELETE`: Resource removal or deactivation.
3. **Action Sub-Routes**: State transitions are expressed as explicit sub-resource actions:
   - `POST /api/v1/orders/:id/accept`
   - `POST /api/v1/orders/:id/reject`
   - `POST /api/v1/trips/:id/start`
   - `POST /api/v1/trips/:id/close`
   - `POST /api/v1/invoices/:id/verify`

---

## 6. Variable-Based Message & Error Code Constants

To prevent typographical errors and enable centralized localization, raw literal strings are **never hardcoded in controllers or services**. All user-facing strings are stored in `backend/src/shared/constants/messages.ts`:

```typescript
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_OTP: 'INVALID_OTP',
  SAME_ADMIN_VERIFICATION_DENIED: 'SAME_ADMIN_VERIFICATION_DENIED',
  TRIP_ALREADY_CLOSED: 'TRIP_ALREADY_CLOSED',
} as const;

export const MESSAGES = {
  SUCCESS: {
    OPERATION_COMPLETED: 'Operation completed successfully',
  },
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

## 7. Related Documentation

- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular layers.
- 📖 **[Database Documentation](database.md)**: Complete database schema and migration reference.
- 📖 **[API Documentation](api-documentation.md)**: RESTful endpoints catalogue and Swagger reference.
