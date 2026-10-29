# 🧪 HireD Testing Strategy & Quality Assurance Runbook

This document details the automated testing pyramid, quality gates, test commands, and verification criteria for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Quality Assurance Philosophy & Testing Pyramid](#1-quality-assurance-philosophy--testing-pyramid)
- [2. Backend Automated Test Suites (Jest)](#2-backend-automated-test-suites-jest)
  - [2.1 Test Suite Metrics & Verification](#21-test-suite-metrics--verification)
  - [2.2 Execution Commands](#22-execution-commands)
  - [2.3 Test Suite Breakdown](#23-test-suite-breakdown)
- [3. Frontend Quality Gates & Type Safety](#3-frontend-quality-gates--type-safety)
  - [3.1 Admin Web Portal](#31-admin-web-portal)
  - [3.2 B2B Corporate Partner Portal](#32-b2b-corporate-partner-portal)
  - [3.3 Driver Cross-Platform Mobile Application](#33-driver-cross-platform-mobile-application)
- [4. Critical Business Logic Scenarios Verified](#4-critical-business-logic-scenarios-verified)
- [5. Zero-Regression Release Checklist](#5-zero-regression-release-checklist)
- [6. Related Documentation](#6-related-documentation)

---

## 1. Quality Assurance Philosophy & Testing Pyramid

HireD implements a comprehensive, multi-layered quality verification process:

```text
               ▲
              / \
             /   \      E2E & Integration Tests (15%)
            /     \     - Order-to-Trip End-to-End Lifecycle
           /───────\    - Driver KYC Document Multipart Uploads
          /         \
         /           \   Domain & Service Unit Tests (65%)
        /             \  - Rate Immutability & Financial Calculations
       /               \ - Dual-Admin Invoice State Machine
      /                 \- Role-Based Data Sanitization & Confidentiality
     /───────────────────\
    /                     \ Static Analysis & Type Checking (20%)
   /                       \- TypeScript Strict Mode (`noEmit`)
  /                         \- DTO Schema Validation (`class-validator` / `zod`)
 /───────────────────────────\
```

---

## 2. Backend Automated Test Suites (Jest)

### 2.1 Test Suite Metrics & Verification

All automated backend test suites run on **Jest** against both mock repositories and the built-in in-memory / live PostgreSQL database engine:

- **Total Test Suites**: `14`
- **Total Automated Tests**: `197`
- **Pass Rate Target**: `100% (197 / 197 passing)`
- **Snapshots**: `0` (clean deterministic assertions)

### 2.2 Execution Commands

```bash
# 1. Run all 14 test suites
cd backend
npm test

# 2. Run tests in live watch mode during active development
npm run test:watch

# 3. Generate detailed code coverage report
npm run test:cov
```

### 2.3 Test Suite Breakdown

| Suite # | Test Spec Path | Focus Area | Key Invariants Tested |
|---|---|---|---|
| 1 | `src/modules/health/controller/health.controller.spec.ts` | Health & Diagnostics | Endpoint availability, system uptime, and DB health reporting |
| 2 | `src/modules/geo/service/geo.service.spec.ts` | Postal PIN & Geo | Indian Postal PIN cache, district resolution, route estimation |
| 3 | `src/modules/drivers/service/drivers-availability.spec.ts` | Driver Scheduling | Shift overlap validation, calendar dates, online status toggles |
| 4 | `src/modules/trips/service/company-order-trip-lifecycle.spec.ts` | Order -> Trip Transit | Dynamic driver assignment, snapshot creation, status transitions |
| 5 | `src/modules/companies/service/companies.service.spec.ts` | B2B Partner Accounts | Corporate uniqueness, status machine, revenue split validation |
| 6 | `src/modules/auth/service/auth.service.spec.ts` | IAM & Tokens | Argon2 hashing, refresh token rotation, phone-first registration |
| 7 | `src/modules/drivers/service/drivers.service.spec.ts` | Driver KYC Engine | 5-step dossier review, PIN code linkage, approval/rejection audit |
| 8 | `src/shared/storage/storage.service.spec.ts` | Object Storage | Cloudflare R2 upload URLs, MIME type validation, file cleanup |
| 9 | `src/modules/orders/service/orders.service.spec.ts` | Dispatch Order Intake | Order acceptance, rejection alerts, ETA calculation |
| 10 | `src/modules/drivers/controller/drivers.controller.spec.ts` | Driver API Controller | Endpoint DTO bindings, KYC upload routes, HTTP statuses |
| 11 | `src/modules/companies/controller/companies.controller.spec.ts` | Company API Controller | Partner CRUD operations, document status updates |
| 12 | `src/modules/trips/service/trips.service.spec.ts` | Trip Execution & Privacy | Closing OTP verification, biometric selfie check, wallet payout |
| 13 | `src/modules/orders/company-orders.e2e-spec.ts` | B2B Order Flow (E2E) | Company isolation, order cancellation, schedule validation |
| 14 | `src/modules/drivers/drivers-upload.e2e-spec.ts` | Document Uploads (E2E) | Multipart compliance uploads, KYC dossier submission |

---

## 3. Frontend Quality Gates & Type Safety

### 3.1 Admin Web Portal

```bash
cd admin-portal

# 1. Typecheck and compile production bundle
npm run build

# 2. Fast linting via Oxlint
npm run lint

# 3. Unit test suite
npm test
```

### 3.2 B2B Corporate Partner Portal

```bash
cd b2b-portal

# 1. Typecheck and compile production bundle
npm run build

# 2. Fast linting via Oxlint
npm run lint

# 3. Unit & Integration test suite
npm test

# 4. Playwright cross-browser responsive checks
npm run test:responsive
```

### 3.3 Driver Cross-Platform Mobile Application

```bash
cd driver-app

# 1. TypeScript full codebase typecheck
npx tsc --noEmit

# 2. Expo project diagnostics
npx expo-doctor
```

---

## 4. Critical Business Logic Scenarios Verified

### 1. Driver Financial Confidentiality & Data Sanitization
- **Rule**: Commercial drivers must never see customer gross fares (`trip_amount`) or company commission percentages (`driver_share_percent`).
- **Verification**: `trips.service.spec.ts` asserts that when any trip is retrieved by a driver, `trip_amount` and split rates are strictly stripped. While the trip is incomplete, `driver_share_amount` is hidden. Upon trip completion, only the driver's designated payout share is revealed.

### 2. Historical Rate Immutability
- **Rule**: If an administrator modifies an enterprise partner's split ratio (e.g. from 30% to 35%), previously closed trips and existing payroll records must NEVER be recalculated.
- **Verification**: `company-order-trip-lifecycle.spec.ts` confirms that trip creation and closure freeze snapshot data in JSONB and persistence tables, preserving historical accounting records permanently.

### 3. Atomic Driver Wallet Payout & Double-Credit Prevention
- **Rule**: Submitting the client's 6-digit closing OTP must execute a single atomic database transaction that transitions trip status to `completed`, writes a `payroll_records` entry, and increments the driver's `wallets` balance.
- **Verification**: Tests verify that concurrent OTP submissions or re-closing an already completed trip are rejected, preventing duplicate payouts.

### 4. Dual-Admin Invoicing Sign-Off
- **Rule**: Monthly billing statements generated for B2B clients cannot be verified or published by a single administrator.
- **Verification**: Unit tests verify that `POST /api/v1/invoices/:id/verify` rejects a second verification attempt submitted by the same admin user ID that created or first verified the statement (`SAME_ADMIN_VERIFICATION_DENIED`).

---

## 5. Zero-Regression Release Checklist

Before pushing changes to `dev` or creating a pull request for `main`:

- [ ] All 14 backend test suites pass with 0 failures (`cd backend && npm test`).
- [ ] Admin Portal compiles cleanly with no TypeScript errors (`cd admin-portal && npm run build`).
- [ ] B2B Portal compiles cleanly with no TypeScript errors (`cd b2b-portal && npm run build`).
- [ ] Driver App passes full TypeScript typecheck (`cd driver-app && npx tsc --noEmit`).
- [ ] Database migrations execute idempotently from `001` through `016`.
- [ ] No secret keys or private credentials are committed to version control.

---

## 6. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and development accounts.
- 📖 **[Backend Server Documentation](../backend/README.md)**: Architecture, migrations, and testing scripts.
- 📖 **[API Documentation](api-documentation.md)**: RESTful endpoints catalogue and Swagger reference.
- 📖 **[Security Guidelines](security.md)**: RBAC rules, data masking, and defense guidelines.
