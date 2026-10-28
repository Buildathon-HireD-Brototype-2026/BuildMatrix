# 📋 HireD Known Operational Boundaries, MVP Assumptions & Roadmap

This document outlines the architectural boundaries, business assumptions, resolved issues from release audits, and roadmap milestones for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Phase 1 MVP Core Business Assumptions](#1-phase-1-mvp-core-business-assumptions)
- [2. Enforced Security & Privacy Safeguards](#2-enforced-security--privacy-safeguards)
- [3. Operational Boundaries & Offline Integrations](#3-operational-boundaries--offline-integrations)
- [4. Discovered PRD Issues & Technical Gaps Resolution Matrix](#4-discovered-prd-issues--technical-gaps-resolution-matrix)
  - [4.1 Resolved Release Readiness Issues](#41-resolved-release-readiness-issues)
  - [4.2 Verification of Admin Operations Dashboard Live Telemetry](#42-verification-of-admin-operations-dashboard-live-telemetry)
- [5. Future Roadmap Milestones (Phase 2 & Beyond)](#5-future-roadmap-milestones-phase-2--beyond)
- [6. Related Documentation](#6-related-documentation)

---

## 1. Phase 1 MVP Core Business Assumptions

1. **Dispatcher Pricing Authority**:
   - Platform Administrators retain exclusive authority to confirm or adjust freight amounts (`trip_amount`) upon accepting an inbound order.
   - The agreed trip price remains editable until the trip enters the `completed` state, at which point amounts are permanently frozen.

2. **Automated Driver Assignment**:
   - Fleet dispatchers assign trips directly to drivers.
   - Drivers do not accept or reject assignments; dispatches appear immediately in the Driver App under active dispatches to ensure guaranteed enterprise fulfillment.

3. **Confidential Revenue Splits**:
   - Corporate commercial margins and company split percentages (`company_share_percent`) are strictly hidden from drivers.
   - Incomplete trips hide all financial metrics from the driver. Completed trips expose only the driver's designated payout share (`driver_share_amount`).

4. **Transit Expense Segregation**:
   - Operational transit expenses logged by drivers during transit (highway tolls, parking permits, fuel receipts) are itemized for client reimbursement and closure reports.
   - Route expenses are reimbursed independently and are not factored into or subtracted from the baseline revenue split calculation.

---

## 2. Enforced Security & Privacy Safeguards

1. **Dual-Admin Verification State Machine**:
   - Monthly corporate billing statements (`monthly_statements`) require approval from two distinct administrators before publishing.
   - If the same administrator attempts to submit the secondary sign-off, the request is rejected with `SAME_ADMIN_VERIFICATION_DENIED` (HTTP 403).

2. **Historical Rate & Profile Immutability**:
   - At trip creation and driver assignment, the system freezes immutable snapshots of driver credentials (`driver_snapshot`) and company commercial settings (`company_snapshot`) in JSONB.
   - Future updates to an enterprise partner's split ratio (e.g. changing from 30% to 35%) apply strictly to future trips and never recalculate historical transactions.

3. **Tenant & Driver Isolation**:
   - Corporate partners may query only orders and trips associated with their authenticated `company_id`. Cross-tenant queries return `404 Not Found`.
   - Drivers may query only trips assigned to their authenticated `driver_id` (`DRV-202`). Attempting to access another driver's trip ID returns `404 Not Found`.

4. **Biometric Pre-Trip Selfie & Closing OTP**:
   - Drivers must capture a live pre-trip selfie before the system allows transitioning a trip from `assigned` to `ongoing`.
   - Trip completion strictly requires the client's 6-digit closing OTP handed over at the destination, preventing premature or fraudulent closures.

---

## 3. Operational Boundaries & Offline Integrations

1. **B2B Billing Settlement**:
   - Corporate enterprise partners settle monthly invoices directly with HireD via institutional banking rails (NEFT, RTGS, Wire Transfer).
   - In-app payment gateways (e.g., Stripe, Razorpay) are not integrated in Phase 1 MVP; external transaction references (UTR numbers) are recorded by administrators.

2. **Driver Digital Wallet Withdrawals**:
   - Driver trip earnings are credited to digital wallets immediately upon OTP verification.
   - Actual cash-out disbursements to personal driver bank accounts are executed offline through fleet payroll batches.

3. **SMS OTP Gateway Fallback**:
   - For rapid developer onboarding and testing in regions with SMS gateway latency, administrators can activate dynamic OTP bypass mode with a configurable demo code (e.g., `123456`).

---

## 4. Discovered PRD Issues & Technical Gaps Resolution Matrix

During the comprehensive line-by-line PRD and Technical Guidelines audit, 7 release readiness gaps were discovered and systematically resolved across the platform.

### 4.1 Resolved Release Readiness Issues

| # | Priority | Module | Discovered Issue | Resolution Details | Branch / PR | Status |
|---|:---:|---|---|---|:---:|:---:|
| **1** | **P0** | `admin-portal` | **Dedicated Tax Invoices Screen Missing**: Both `/invoices` and `/monthly-statements` routed to statement list. No formal invoice screen (`INV-...`) for tax breakdowns or offline payment reconciliation. | Implemented dedicated `TaxInvoicesPage.tsx` (`/tax-invoices`), distinct sidebar navigation, invoice detail modal with GST breakdown, and approval/rejection endpoints. | PR #94 / Branch #77 | ✅ **Resolved** |
| **2** | **P0** | `b2b-portal` | **Missing Live Shipment Telemetry & Closing OTP Widget**: B2B Dashboard lacked live delivery radar and trip closing OTP display required by PRD D-09. | Implemented persistent live shipment radar card with quick 1-click OTP copy button, order filter tabs, and real-time status badges. | PR #91 / Branch #75 | ✅ **Resolved** |
| **3** | **P0** | `b2b-portal` | **Invoice Payment Proof Upload Missing**: B2B invoice view was read-only with no payment submission mechanism for offline corporate settlements. | Implemented streamlined offline payment proof modal (UTR number, payment date, paid amount, receipt file upload) transitioning status to `payment_submitted`. | PR #93 / Branch #76 | ✅ **Resolved** |
| **4** | **P1** | `admin-portal` | **Admin Dashboard Hardcoded Mock Data & USD ($) Currency**: Dashboard used static placeholder numbers and US Dollar (`$`) formatting instead of live API metrics and Indian Rupees (`₹`). | Integrated live aggregation service `dashboardApi.getDashboardData()` connecting active trips, pending orders, drivers, and statement totals in INR (`₹`) via `formatCurrency()`. | PR #92 / Branch #74 | ✅ **Resolved** |
| **5** | **P1** | `backend` | **Predictable Dev OTP & Silent Nodemailer Console Fallback**: OTP generator defaulted to hardcoded `123456`, and missing mail credentials logged silently without error. | Implemented strict dual-mode OTP engine: configurable secure Nodemailer email delivery with explicit HTML template vs strict dynamic dev mode. | PR #104 / Branch #96 | ✅ **Resolved** |
| **6** | **P2** | `driver-app` | **Missing Automated Test Directory in Driver App**: `driver-app/` lacked automated test suite and test script, violating Technical Guidelines Section 4.3 & 19.2. | Created `driver-app/tests/` with 5 test suites (`auth`, `onboarding`, `availability`, `trips`, `wallet`), tsx runner, and verified 49 passing tests. | PR #109 / `fix/p2-driver-app-tests-and-order-source` | ✅ **Resolved** |
| **7** | **P2** | `backend` | **Order Booking Source Tracking in Legacy Schemas**: Historical orders lacked explicit `source` column (`portal` vs `admin`), defaulting to null. | Added strict `source: OrderSource` typing in models/DTOs, along with database migration `023_add_order_source.sql` with automatic backfill query. | PR #109 / `fix/p2-driver-app-tests-and-order-source` | ✅ **Resolved** |
| **8** | **P2** | `admin-portal` & `b2b-portal` | **Portal Testing Directory & Workflow Coverage**: `admin-portal` lacked `tests/` directory (violating §4.1) and trip/driver suites; `b2b-portal` lacked automated trip test suite. | Created `admin-portal/tests/` (139 passing tests across 11 suites including §19.2 full lifecycle test) and `b2b-portal/tests/trips.mjs` (all 6 suites passing). | PR #110 / `fix/portal-testing-admin-b2b` | ✅ **Resolved** |

### 4.2 Verification of Admin Operations Dashboard Live Telemetry

- **Source Branch & PR**: Implemented in branch `74-featadmin-portal-overhaul-admin-dashboard-with-live-telemetry-active-trips-radar-inr-formatting-and-pending-order-actions` and merged into `dev` via PR #92 (`a0b6315c`).
- **Telemetry Integration**: `admin-portal/src/features/dashboard/pages/DashboardPage.tsx` directly calls `dashboardApi.getDashboardData()` which executes parallel fetches from:
  - `GET /api/v1/admin/dashboard/metrics` (Active trips, pending orders, available fleet count, billing totals)
  - `GET /api/v1/admin/trips` (Live dispatches, driver assignments, transit progress)
  - `GET /api/v1/admin/orders` (Pending orders requiring dispatcher action)
  - `GET /api/v1/admin/statements` (Current billing period draft and verified totals)
  - `GET /api/v1/admin/audit-logs` (Live operations activity stream)
- **Currency & Localization**: Formatted via `formatCurrency(amount, 'INR')` in `src/utils/formatters.ts` producing `₹` symbols (Indian Rupees) with Indian numbering format (lakhs/crores).
- **Automated Verification**: Covered in `src/features/dashboard/dashboard.test.ts` with explicit assertions:
  - `formats amounts in Indian Rupees (₹) by default and contains no $ symbol`
  - `computes current month, starting day 1, end of month, and current year dynamically`
  - `DashboardApi Telemetry Aggregation & Resilience fetches and merges metrics, ongoing trips, pending orders, and open statements`

---

## 5. Future Roadmap Milestones (Phase 2 & Beyond)

| Milestone | Target Capability | Description |
|---|---|---|
| **M1** | **Direct Payment Gateway** | Automated B2B credit card and corporate NetBanking checkout for invoice payments. |
| **M2** | **Automated Driver Instant Payouts** | Direct integration with UPI / IMPS payout APIs for instant driver bank account cash-out. |
| **M3** | **Conversational Booking** | Omnichannel transport booking via dedicated WhatsApp and Telegram dispatch bots. |
| **M4** | **IoT Telematics & Live GPS Tracking** | Real-time OBD-II vehicle tracking, geofenced trip auto-start, and dynamic speed monitoring. |
| **M5** | **Granular Admin Role Tiers** | Fine-grained RBAC permissions distinguishing Dispatchers, KYC Compliance Officers, and Financial Accountants. |

---

## 6. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and demo credentials.
- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular boundaries.
- 📖 **[Technical Decisions (ADRs)](technical-decisions.md)**: Architectural decision records and engineering rationale.
- 📖 **[Security Guidelines](security.md)**: Cryptographic defenses, RBAC, and data masking.
- 📖 **[Testing Guidelines](testing.md)**: Test suites, execution commands, and zero-regression standards.
