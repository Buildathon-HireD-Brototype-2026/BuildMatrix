# 📋 HireD Known Issues, Technical Gaps & Defect Register

This document is the official **Known Issues and Technical Defect Register** for the **HireD Transportation Management System (TMS)** Phase 1 MVP release. It tracks discovered architectural gaps, functional defects, pending UI/UX and security tasks, and operational workarounds across the Backend API, Admin Web Portal, B2B Business Portal, and Driver Mobile Application.

---

## 📑 Table of Contents

- [1. Issue Tracking & Severity Taxonomy](#1-issue-tracking--severity-taxonomy)
- [2. Critical Known Issues (P0)](#2-critical-known-issues-p0)
  - [Issue 1: Admin Portal Invoice Screen & Verification Options Misalignment](#issue-1-admin-portal-invoice-screen--verification-options-misalignment)
  - [Issue 2: Backend Automated Test Suites Mocking & DB Connection Hook Timeouts](#issue-2-backend-automated-test-suites-mocking--db-connection-hook-timeouts)
- [3. High Priority Known Issues (P1)](#3-high-priority-known-issues-p1)
  - [Issue 3: B2B Company Portal Invoice Details: Offline Payment Proof & Receipt Upload Missing](#issue-3-b2b-company-portal-invoice-details-offline-payment-proof--receipt-upload-missing)
  - [Issue 4: Admin & Company Dashboards Hardcoded Mock Data & Currency Formatting](#issue-4-admin--company-dashboards-hardcoded-mock-data--currency-formatting)
  - [Issue 5: Predictable Dev OTP (`123456`) & Silent Nodemailer Console Fallback](#issue-5-predictable-dev-otp-123456--silent-nodemailer-console-fallback)
- [4. Medium Priority Known Issues (P2)](#4-medium-priority-known-issues-p2)
  - [Issue 6: Missing Automated Test Directory & Runner in Driver App](#issue-6-missing-automated-test-directory--runner-in-driver-app)
  - [Issue 7: Order Booking Source Tracking in Legacy Schemas](#issue-7-order-booking-source-tracking-in-legacy-schemas)
- [5. Pending Security, UI/UX & Integration Review Items](#5-pending-security-uiux--integration-review-items)
- [6. Operational Boundaries & MVP Workarounds](#6-operational-boundaries--mvp-workarounds)
- [7. Related Documentation](#7-related-documentation)

---

## 1. Issue Tracking & Severity Taxonomy

| Severity | Definition | SLA / Release Gate |
|:---:|---|---|
| **🔴 P0 (Critical)** | Core business workflow blocked, data integrity corruption, or severe architectural violation. | Blocker for production release. Must have verified fix or strict operational workaround. |
| **🟡 P1 (High)** | Major functional degradation, security/communication risk, or misleading UI/UX data display. | Must be addressed before public partner onboarding. |
| **🔵 P2 (Medium)** | Technical debt, schema migration legacy gaps, or test automation directory omissions. | Target fix in release hardening sprint. |

---

## 2. Critical Known Issues (P0)

### Issue 1: Admin Portal Invoice Screen & Verification Options Misalignment
- **Severity**: 🔴 Critical (P0)
- **Component**: Admin Web Portal (`admin-portal`)
- **Affected Files**:
  - `admin-portal/src/components/layout/Sidebar/Sidebar.tsx`
  - `admin-portal/src/app/routes.tsx`
  - `admin-portal/src/features/invoices/pages/InvoicesPage.tsx`
- **Problem Statement**:
  Both `/invoices` and `/monthly-statements` routed to `InvoicesPage.tsx` (which is strictly titled *"Monthly Company Statements"*). There was no dedicated Tax Invoices screen (`INV-...`) to manage formal invoices, view tax breakdowns, or reconcile offline payments. Additionally, statement verification was hidden inside dynamic table rows; if no statement had been consolidated yet, the screen displayed an empty state with no visible verification queue or pending actions.
- **Operational Impact**:
  Administrators could not inspect individual tax invoices separately from consolidated billing statements, and second-admin verification was difficult to discover during initial onboarding.
- **Interim Workaround / Fix Details**:
  Separate routes must be enforced (`/tax-invoices` vs `/monthly-statements`), with dedicated sidebar navigation items and an explicit statement consolidation step before verification actions become visible.

---

### Issue 2: Backend Automated Test Suites Mocking & DB Connection Hook Timeouts
- **Severity**: 🔴 Critical (P0)
- **Component**: Backend API (`backend`)
- **Affected Files**:
  - `backend/src/modules/trips/repository/trips.repository.spec.ts`
  - `backend/src/modules/geo/service/geo.service.spec.ts`
  - `backend/test/drivers-upload.e2e-spec.ts`
- **Problem Statement**:
  Running `npm test` in `backend` yielded up to 28 test failures across 3 test suites due to unmocked PostgreSQL connection pools and hook timeouts on `onModuleInit()`. This violated Technical Guidelines Sections 19.1 & 30.
- **Operational Impact**:
  CI/CD pipelines failed to execute deterministic regression testing without a running live PostgreSQL database container.
- **Interim Workaround / Fix Details**:
  Repositories and external services must provide clean dependency injection mocks with Jest spies to ensure automated suites pass in purely isolated offline environments.

---

## 3. High Priority Known Issues (P1)

### Issue 3: B2B Company Portal Invoice Details: Offline Payment Proof & Receipt Upload Missing
- **Severity**: 🟡 High Priority (P1)
- **Component**: B2B Business Portal (`b2b-portal`)
- **Affected File**:
  - `b2b-portal/src/features/billing/pages/InvoiceDetailsPage.tsx`
- **Problem Statement**:
  The B2B Invoice Details page was completely read-only. In B2B offline settlements, corporate enterprise customers must be able to submit payment confirmation (UTR transaction reference, payment date, paid amount) and upload the bank deposit/wire transfer receipt PDF/image. Without an upload mechanism, invoices remained permanently stuck in `unpaid`/`pending` status.
- **Operational Impact**:
  Corporate clients had to manually email payment receipts to platform administrators outside the platform, leading to delayed payment reconciliation and unrecorded audit trails.
- **Interim Workaround / Fix Details**:
  Provide an offline payment submission form with UTR input, payment date, and multipart receipt file upload transitioning invoice status to `payment_submitted`.

---

### Issue 4: Admin & Company Dashboards Hardcoded Mock Data & Currency Formatting
- **Severity**: 🟡 High Priority (P1)
- **Component**: Admin Web Portal & B2B Portal (`admin-portal`, `b2b-portal`)
- **Affected Files**:
  - `admin-portal/src/features/dashboard/pages/DashboardPage.tsx`
  - `b2b-portal/src/features/dashboard/pages/DashboardPage.tsx`
- **Problem Statement**:
  Initial dashboard implementations made zero network requests, rendering static hardcoded metric arrays (e.g. Active Trips: 48, Pending Orders: 14, Drivers: 62, Statements: $128,450). Furthermore, values were formatted in US Dollars (`$`) instead of Indian Rupees (`₹`), causing currency symbol confusion for Indian logistics operations.
- **Operational Impact**:
  Dispatchers and corporate managers viewing the home screen saw stale mock telemetry that did not reflect actual database records, and financial totals displayed an incorrect currency symbol.
- **Interim Workaround / Fix Details**:
  Connect dashboard pages to live API telemetry endpoints (`dashboardApi.getDashboardData()` / `companyDashboardApi.getDashboardData()`) and enforce `formatCurrency(amount, 'INR')` across all cards, tables, and feeds.

---

### Issue 5: Predictable Dev OTP (`123456`) & Silent Nodemailer Console Fallback
- **Severity**: 🟡 High Priority (P1)
- **Component**: Backend Auth & Communication (`backend`)
- **Affected Files**:
  - `backend/src/shared/utils/otp.util.ts`
  - `backend/src/shared/mail/mail.service.ts`
- **Problem Statement**:
  `OtpUtil.generateNumericOtp()` returned a hardcoded `'123456'` whenever `process.env.NODE_ENV !== 'production'`. In `MailService`, when SMTP credentials were not configured or an error occurred, the service silently logged the OTP to the server console while returning `true`, preventing actual email delivery to corporate partners without notifying the user of the dispatch failure.
- **Operational Impact**:
  Security vulnerability if dev mode flags leak into staging/production; corporate partners requesting password resets or order notifications do not receive real emails when SMTP is misconfigured.
- **Interim Workaround / Fix Details**:
  Enforce a strict dual-mode architecture: Production and staging require valid SMTP credentials with explicit Nodemailer transport errors; developer bypass mode must be explicitly flagged and restricted.

---

## 4. Medium Priority Known Issues (P2)

### Issue 6: Missing Automated Test Directory & Runner in Driver App
- **Severity**: 🔵 Medium Priority (P2)
- **Component**: Driver Mobile App (`driver-app`)
- **Affected Files**:
  - `driver-app/package.json`
  - `driver-app/tests/` (missing)
- **Problem Statement**:
  `driver-app/package.json` contained no automated test runner script (e.g. `test`), and no `driver-app/tests/` directory existed in the codebase, violating Technical Guidelines Sections 4.3 & 19.2.
- **Operational Impact**:
  Driver mobile business logic (earnings calculation, availability scheduling, trip lifecycle state transitions, biometric upload payload validation) could not be verified automatically in CI.
- **Interim Workaround / Fix Details**:
  Add `driver-app/tests/` with modular test suites (`auth`, `onboarding`, `availability`, `trips`, `wallet`) and configure a test runner script (`tsx --test tests/**/*.test.ts`).

---

### Issue 7: Order Booking Source Tracking in Legacy Schemas
- **Severity**: 🔵 Medium Priority (P2)
- **Component**: Backend Orders Module (`backend`)
- **Affected Files**:
  - `backend/src/modules/orders/model/orders.model.ts`
  - `backend/src/shared/database/migrations/`
- **Problem Statement**:
  Historical order records lacked an explicit `source` column (`'portal'` vs `'admin'`). In legacy database schemas, existing rows defaulted to `null` unless backfilled by migration scripts, complicating channel analytics (tracking B2B portal orders vs phone/WhatsApp orders logged by dispatchers per PRD Section 1.4).
- **Operational Impact**:
  Reports and analytics queries filtering by order intake channel return inaccurate counts for older records.
- **Interim Workaround / Fix Details**:
  Add `source` column with `NOT NULL DEFAULT 'portal'` constraint and run SQL migration `UPDATE orders SET source = 'portal' WHERE source IS NULL;`.

---

## 5. Pending Security, UI/UX & Integration Review Items

The following technical items remain under active review and are scheduled for release hardening:

1. **Security & Vulnerability Review**:
   - Comprehensive penetration testing of multipart file upload endpoints (`/admin/drivers/:id/documents`, `/company/invoices/:id/payment`).
   - Rate limiting audit on authentication and OTP submission endpoints to prevent brute-force attacks across all three portals.
   - JWT refresh token rotation edge cases during concurrent tab sessions.

2. **UI/UX Polish & Responsiveness**:
   - Mobile and tablet viewport audit for complex tabular data in Admin Portal (`TripsPage.tsx`, `DriversPage.tsx`, `TaxInvoicesPage.tsx`).
   - Handling long truncated text in pickup/drop location addresses on small screen viewports.
   - Offline indicators in the Driver App when network connectivity drops during transit.

3. **Database Migration Idempotency & Staging Parity**:
   - Verification that migrations `001` through `023` execute cleanly on fresh production databases without manual interventions.

---

## 6. Operational Boundaries & MVP Workarounds

The following operational characteristics represent accepted MVP Phase 1 boundaries rather than bugs:

1. **Direct Bank Settlement (No In-App Payment Gateway)**:
   - Corporate partners settle invoices offline via institutional banking rails (NEFT, RTGS, IMPS). In-app payment gateways (Razorpay, Stripe) are slated for Phase 2 (Roadmap Milestone M1).
2. **Offline Driver Wallet Cash-Out**:
   - Drivers receive immediate digital wallet credit upon closing OTP verification. Physical transfers to personal bank accounts are executed via weekly administrative payroll batches rather than instant automated UPI disbursals (Roadmap Milestone M2).
3. **Dispatcher Manual Booking for Phone/WhatsApp Orders**:
   - Phase 1 MVP does not include an AI conversational booking bot (Roadmap Milestone M3). Orders received via phone or WhatsApp are manually entered into the platform by dispatchers via `POST /api/v1/admin/orders`.
4. **Single-Tier Admin Role Hierarchy**:
   - Phase 1 MVP does not implement sub-roles (e.g. separating Dispatchers, KYC Officers, and Accountants). All admin accounts hold equal permissions, and any two distinct admin accounts satisfy the two-person statement verification requirement.

---

## 7. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and development accounts.
- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular boundaries.
- 📖 **[Technical Decisions (ADRs)](technical-decisions.md)**: Architectural decision records and engineering rationale.
- 📖 **[Security Guidelines](security.md)**: Cryptographic defenses, RBAC, and data masking.
- 📖 **[Testing Guidelines](testing.md)**: Test suites, execution commands, and zero-regression standards.
