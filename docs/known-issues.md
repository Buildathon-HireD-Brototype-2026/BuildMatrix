# 📋 HireD Known Issues, Security Deficiencies & UI/UX Improvement Register

This document is the official **Defect Register, Security Audit, and UI/UX Improvement Tracker** for the **HireD Transportation Management System (TMS)** Phase 1 MVP. It details all completed fixes, active security risks, UI/UX responsiveness gaps, operational workarounds, and planned hardening items across the platform.

---

## 📑 Table of Contents

- [1. Status Overview & Release Verification](#1-status-overview--release-verification)
- [2. Completed & Resolved Issues (Audit Verification)](#2-completed--resolved-issues-audit-verification)
- [3. Active Security Gaps & Hardening Needed](#3-active-security-gaps--hardening-needed)
  - [SEC-01: Rate Limiting & Anti-Brute-Force Protection on Auth & OTP Endpoints](#sec-01-rate-limiting--anti-brute-force-protection-on-auth--otp-endpoints)
  - [SEC-02: Multipart Document Upload Validation (MIME Magic Bytes vs Content-Type)](#sec-02-multipart-document-upload-validation-mime-magic-bytes-vs-content-type)
  - [SEC-03: Account Enumeration Hardening on Password Reset & Login Routes](#sec-03-account-enumeration-hardening-on-password-reset--login-routes)
  - [SEC-04: Web Portal Access Token Storage (`localStorage` vs HTTP-Only Cookies)](#sec-04-web-portal-access-token-storage-localstorage-vs-http-only-cookies)
  - [SEC-05: Strict SMTP Transport Validation vs Silent Console Fallbacks](#sec-05-strict-smtp-transport-validation-vs-silent-console-fallbacks)
- [4. Active UI/UX Gaps & Front-End Polish Needed](#4-active-uiux-gaps--front-end-polish-needed)
  - [UI-01: Mobile & Tablet Viewport Adaptability on Complex Admin Tables](#ui-01-mobile--tablet-viewport-adaptability-on-complex-admin-tables)
  - [UI-02: Long Address Truncation & Card Layout Alignment](#ui-02-long-address-truncation--card-layout-alignment)
  - [UI-03: Standardized 12-Hour (AM/PM) Time & Date Picker Experience](#ui-03-standardized-12-hour-ampm-time--date-picker-experience)
  - [UI-04: Driver Mobile App Network Interruption & Offline Mode Banner](#ui-04-driver-mobile-app-network-interruption--offline-mode-banner)
  - [UI-05: First-Time Onboarding Empty States & Operational Guidance](#ui-05-first-time-onboarding-empty-states--operational-guidance)
  - [UI-06: Color Contrast & WCAG 2.1 AA Compliance in Theme Toggles](#ui-06-color-contrast--wcag-21-aa-compliance-in-theme-toggles)
- [5. Operational Boundaries & MVP Architecture Limitations](#5-operational-boundaries--mvp-architecture-limitations)
- [6. Related Documentation](#6-related-documentation)

---

## 1. Status Overview & Release Verification

| Domain | Status | Key Focus Area |
|---|:---:|---|
| **Automated Test Suites** | ✅ **COMPLETED** | Driver App tests (`driver-app/tests/`), Admin Portal tests (`admin-portal/tests/`), B2B tests (`b2b-portal/tests/`), and Backend Jest suites running 100% passing. |
| **Schema & Database Migrations** | ✅ **COMPLETED** | Order booking source tracking (`'portal'` vs `'admin'`) enforced with `023_add_order_source.sql` backfill. |
| **Security Auditing** | ⚠️ **ACTION REQUIRED** | Rate limiting, MIME verification on multipart uploads, account enumeration mitigation, and token persistence hardening. |
| **UI/UX & Responsiveness** | ⚠️ **ACTION REQUIRED** | Tablet/mobile viewport overflow handling, Indian 12-hour datetime pickers, offline network banners on mobile, and dark mode contrast. |

---

## 2. Completed & Resolved Issues (Audit Verification)

The following items from the initial PRD evaluation have been **fully resolved and verified**:

1. **Driver App Test Directory & Automation (Technical Guidelines §4.3 & §19.2)**:
   - **Resolution**: Created `driver-app/tests/` with 5 modular test suites (`auth`, `onboarding`, `availability`, `trips`, `wallet`), tsx runner configuration, and verified 49 passing tests.
   - **PR / Commit**: PR #109 (`fix/p2-driver-app-tests-and-order-source`).
2. **Order Booking Source Tracking**:
   - **Resolution**: Added strict `source: OrderSource` typing (`'portal'` vs `'admin'`) in backend DTOs and models with migration `023_add_order_source.sql` backfilling legacy records.
   - **PR / Commit**: PR #109 (`fix/p2-driver-app-tests-and-order-source`).
3. **Admin Portal & B2B Portal Test Directory Compliance (§4.1 & §4.2)**:
   - **Resolution**: Created `admin-portal/tests/` (139 passing tests across 11 suites including §19.2 full lifecycle integration) and `b2b-portal/tests/trips.mjs` (all 6 suites passing).
   - **PR / Commit**: PR #110 (`fix/portal-testing-admin-b2b`).
4. **Admin Operations Dashboard Telemetry & Currency Standardization**:
   - **Resolution**: Connected live API aggregation via `dashboardApi.getDashboardData()` and converted all numbers to Indian Rupees (`₹`) with zero `$` symbols.
   - **PR / Commit**: PR #92 (`a0b6315c`).
5. **Dedicated Tax Invoices Screen & Payment Verification**:
   - **Resolution**: Created dedicated `/tax-invoices` route and sidebar link, GST tax breakdown viewer, and payment verification/rejection modal.
   - **PR / Commit**: PR #94 (`77-featadmin-portal`).

---

## 3. Active Security Gaps & Hardening Needed

The following security issues and architectural vulnerabilities require active remediation:

### SEC-01: Rate Limiting & Anti-Brute-Force Protection on Auth & OTP Endpoints
- **Severity**: 🔴 Critical (P0)
- **Component**: Backend Auth Module (`backend/src/modules/auth/`)
- **Problem Statement**:
  While `ThrottlerModule` is registered in `app.module.ts`, several sensitive endpoints lack strict per-IP or per-identifier throttling:
  1. `POST /api/v1/auth/driver/verify-otp`: The 6-digit trip closure OTP and login OTP can theoretically be brute-forced (1,000,000 combinations) if automated requests are sent rapidly without triggering rate limit blocks.
  2. `POST /api/v1/auth/forgot-password`: Lack of aggressive throttling allows attackers to flood partner mailboxes or cause SMS gateway exhaustion.
- **Operational Risk**: Credential brute-forcing, denial of service on SMS/SMTP budgets, and fraudulent OTP trip completions.
- **Improvement Needed**:
  - Implement `@Throttle({ default: { limit: 5, ttl: 60000 } })` on all OTP verification and login endpoints.
  - Implement progressive backoff and temporary IP/account lockout after 5 consecutive failed OTP attempts.

---

### SEC-02: Multipart Document Upload Validation (MIME Magic Bytes vs Content-Type)
- **Severity**: 🔴 Critical (P0)
- **Component**: Object Storage & File Uploads (`backend/src/shared/storage/`, `admin-portal`, `b2b-portal`, `driver-app`)
- **Problem Statement**:
  Document uploads (Driver KYC licenses, PAN cards, police verification certificates, offline bank transfer receipts, and pre-trip/closure selfies) validate file types primarily through HTTP `Content-Type` headers and client-side extension checks (`.jpg`, `.png`, `.pdf`).
- **Operational Risk**:
  A malicious actor can spoof the `Content-Type` header (e.g. sending an executable script or HTML payload named `license.pdf` with `Content-Type: application/pdf`). If presigned R2 URLs serve this file without `Content-Disposition: attachment` or strict sandbox headers, stored XSS or arbitrary file delivery risks arise.
- **Improvement Needed**:
  - Implement server-side **magic number inspection** (using `file-type` or buffer header checking) to verify true binary format before uploading to Cloudflare R2.
  - Enforce `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` headers on all presigned download URLs.
  - Enforce strict server-side file size limits (max 5 MB for images, 10 MB for PDF documents).

---

### SEC-03: Account Enumeration Hardening on Password Reset & Login Routes
- **Severity**: 🟡 High Priority (P1)
- **Component**: Authentication APIs (`backend/src/modules/auth/`)
- **Problem Statement**:
  In password reset and login endpoints, the server returns distinct responses for non-existent users (e.g. `"Company account with this email not found"`) versus incorrect credentials.
- **Operational Risk**:
  External attackers can systematically probe email addresses or phone numbers to enumerate valid corporate partner accounts and registered drivers.
- **Improvement Needed**:
  - Standardize password reset responses to return a generic success message: *"If an account matching this email exists, a password reset verification code has been dispatched."*
  - Ensure response timing for existing and non-existing accounts is normalized to prevent timing-based user enumeration.

---

### SEC-04: Web Portal Access Token Storage (`localStorage` vs HTTP-Only Cookies)
- **Severity**: 🟡 High Priority (P1)
- **Component**: Front-End Authentication Clients (`admin-portal`, `b2b-portal`)
- **Problem Statement**:
  Both web portals store JWT access tokens and user profile state in browser `localStorage`.
- **Operational Risk**:
  Any Cross-Site Scripting (XSS) vulnerability introduced via third-party NPM dependencies or unescaped user inputs would allow malicious scripts to read `localStorage` and exfiltrate valid administrator and corporate JWT bearer tokens.
- **Improvement Needed**:
  - Migrate access and refresh tokens to `SameSite=Strict; Secure; HttpOnly` cookies managed exclusively by backend endpoints.
  - If retaining memory tokens, store access tokens purely in JavaScript runtime memory (`inMemoryToken`) with automated refresh via HttpOnly refresh cookie rotation.

---

### SEC-05: Strict SMTP Transport Validation vs Silent Console Fallbacks
- **Severity**: 🟡 High Priority (P1)
- **Component**: Email Notification Subsystem (`backend/src/shared/mail/`)
- **Problem Statement**:
  In development and staging environments lacking live SMTP credentials, `MailService` falls back to printing email bodies to `console.log` while returning `true` (success).
- **Operational Risk**:
  If a production environment suffers an expired SMTP password or network disconnect, critical transaction notifications (order rejections, statement publication, billing receipts) fail silently without triggering alerts or notifying administrators.
- **Improvement Needed**:
  - Provide a strict environment check: when `NODE_ENV === 'production'`, missing SMTP credentials or failed delivery must throw an explicit `InternalServerErrorException` and record an operational audit log.
  - Implement health check probe (`/api/v1/health/mail`) verifying SMTP connection pool status.

---

## 4. Active UI/UX Gaps & Front-End Polish Needed

The following UI/UX usability issues, responsive layout limitations, and visual refinements require active development:

### UI-01: Mobile & Tablet Viewport Adaptability on Complex Admin Tables
- **Severity**: 🟡 High Priority (P1)
- **Component**: Admin Web Portal (`admin-portal`)
- **Affected Screens**:
  - `TripsPage.tsx` (Live Operations Radar)
  - `DriversPage.tsx` (Driver Directory & KYC Queue)
  - `TaxInvoicesPage.tsx` (Tax Invoices Ledger)
- **Deficiency**:
  On tablet viewports (768px – 1024px) and mobile devices (<768px), wide 8-column data tables trigger awkward horizontal page scrolling or truncate key action buttons (e.g., *"Assign Driver"*, *"Verify Statement"*).
- **Improvement Needed**:
  - Implement responsive card view transforms (`sm:hidden` card stack vs `hidden sm:table` row layout) on smaller viewports.
  - Make table action columns sticky to the right edge with drop-shadow separators to ensure buttons remain clickable regardless of scroll position.

---

### UI-02: Long Address Truncation & Card Layout Alignment
- **Severity**: 🔵 Medium Priority (P2)
- **Component**: All Portals (`admin-portal`, `b2b-portal`, `driver-app`)
- **Affected Components**:
  - `ActiveTripsTable.tsx`
  - `OrderDetailsPage.tsx`
  - `TripReportPanel.tsx`
- **Deficiency**:
  Full Indian delivery addresses (e.g. *"Plot No. 42/B, 3rd Phase, Peenya Industrial Area, Bengaluru, Karnataka 560058"*) cause vertical card heights to stretch unevenly in grid views, misaligning adjacent status badges and timestamps.
- **Improvement Needed**:
  - Implement two-line clamped address displays (`line-clamp-2`) with an interactive tooltip or expandable *"View Full Address"* popover.
  - Display a distinct pickup-to-destination route connector visualization (Origin ➔ Destination) rather than stacked plain text strings.

---

### UI-03: Standardized 12-Hour (AM/PM) Time & Date Picker Experience
- **Severity**: 🔵 Medium Priority (P2)
- **Component**: Order Creation & Dispatch Forms (`admin-portal`, `b2b-portal`)
- **Deficiency**:
  Forms currently use standard HTML5 `<input type="time">` and `<input type="date">`. Depending on the user's browser, OS locale, and platform, time inputs default to 24-hour military time without explicit AM/PM indicators, causing accidental order bookings (e.g., booking 02:00 AM instead of 14:00 / 02:00 PM).
- **Improvement Needed**:
  - Deploy a standardized, accessible time-picker component featuring explicit AM/PM toggle pills and 15-minute quick-increment buttons.
  - Disable past dates dynamically and highlight current day with timezone-aware Indian Standard Time (IST) formatting.

---

### UI-04: Driver Mobile App Network Interruption & Offline Mode Banner
- **Severity**: 🟡 High Priority (P1)
- **Component**: Driver Mobile Application (`driver-app`)
- **Deficiency**:
  When drivers navigate through highway underpasses, basement loading docks, or rural delivery corridors with intermittent 4G/5G signals, API calls fail with generic fetch errors without visual feedback. If a driver attempts to start a trip or record an expense while disconnected, the app does not queue the payload.
- **Improvement Needed**:
  - Add a persistent top-of-screen **"Offline Mode – Changes will sync when reconnected"** indicator using `@react-native-community/netinfo`.
  - Cache critical active trip facts (pickup address, client contact phone, drop coordinates) in local storage so details remain viewable without active data.

---

### UI-05: First-Time Onboarding Empty States & Operational Guidance
- **Severity**: 🔵 Medium Priority (P2)
- **Component**: Admin Web Portal & B2B Portal
- **Deficiency**:
  When a newly deployed instance has 0 records (no drivers enrolled, no orders placed, no monthly statements consolidated), screens render bare empty tables with minimal guidance, creating confusion for new dispatchers and partner admins.
- **Improvement Needed**:
  - Add illustrated empty state cards with clear primary call-to-action buttons (e.g., *"No Active Drivers – Invite your first driver or review the onboarding queue"*, *"No Orders Today – Create a dispatch order"*).
  - Include sample demo workflow tours or interactive onboarding tooltips for first-time login sessions.

---

### UI-06: Color Contrast & WCAG 2.1 AA Compliance in Theme Toggles
- **Severity**: 🔵 Medium Priority (P2)
- **Component**: Admin Web Portal & B2B Portal
- **Deficiency**:
  Certain status badges (e.g. `In Transit` emerald text on emerald-container background, and `Unassigned` amber text in dark mode) fall below the 4.5:1 contrast ratio required by WCAG 2.1 Level AA standards.
- **Improvement Needed**:
  - Audit all badge styles with color contrast analyzers.
  - Standardize text-to-background contrast with darker foreground shades (`text-emerald-800 dark:text-emerald-300`) and border outlines for color-blind accessibility.

---

## 5. Operational Boundaries & MVP Architecture Limitations

The following architectural constraints are established boundaries of the Phase 1 MVP and represent future roadmap milestones rather than bugs:

1. **Direct Institutional B2B Banking (No In-App Payment Gateway)**:
   - Corporate partners settle monthly statements via NEFT/RTGS/Wire. In-app automated payment gateway checkouts (Stripe/Razorpay) are planned for Phase 2 (Roadmap Milestone M1).
2. **Weekly Batch Driver Wallet Payouts**:
   - Trip earnings credit immediately to the digital wallet upon closing OTP verification. Physical disbursements to driver bank accounts are executed offline in weekly batches rather than instant automated UPI disbursals (Roadmap Milestone M2).
3. **Manual Phone/WhatsApp Order Entry**:
   - Automated conversational AI dispatch bots (WhatsApp/Telegram) are scheduled for Phase 2 (Roadmap Milestone M3). Orders received by phone are manually logged by platform dispatchers via `POST /api/v1/admin/orders`.
4. **Single-Tier Admin Role Hierarchy**:
   - Phase 1 MVP implements uniform platform administrative accounts. Granular role-based sub-tiers (separating Dispatchers, KYC Officers, and Accountants) are designated for Phase 2 (Roadmap Milestone M5).

---

## 6. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and development accounts.
- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular boundaries.
- 📖 **[Technical Decisions (ADRs)](technical-decisions.md)**: Architectural decision records and engineering rationale.
- 📖 **[Security Guidelines](security.md)**: Cryptographic controls, RBAC, and data protection.
- 📖 **[Testing Strategy](testing.md)**: Automated test commands, metrics, and quality gates.
