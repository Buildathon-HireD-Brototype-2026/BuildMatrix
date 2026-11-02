# 🛡️ HireD Security Architecture, Threat Mitigation & Vulnerability Register

This document details the security architecture, cryptographic controls, Role-Based Access Control (RBAC), tenant isolation standards, and the active **Security Vulnerability Register & Remediation Roadmap** for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Authentication & Token Lifecycle Management](#1-authentication--token-lifecycle-management)
  - [1.1 Password Hashing (Argon2id)](#11-password-hashing-argon2id)
  - [1.2 Dual-Token Architecture & In-Memory Storage](#12-dual-token-architecture--in-memory-storage)
  - [1.3 Anti-Replay Refresh Token Hashing](#13-anti-replay-refresh-token-hashing)
- [2. Role-Based Access Control (RBAC) & Tenant Isolation](#2-role-based-access-control-rbac--tenant-isolation)
  - [2.1 Roles & Guards (Strict 3-Tier Hierarchy)](#21-roles--guards-strict-3-tier-hierarchy)
  - [2.2 Corporate Partner Tenant Isolation](#22-corporate-partner-tenant-isolation)
  - [2.3 Driver Dispatch Ownership Isolation (DRV-202)](#23-driver-dispatch-ownership-isolation-drv-202)
- [3. Driver Financial Confidentiality & Data Sanitization](#3-driver-financial-confidentiality--data-sanitization)
- [4. Dual-Admin Invoicing Integrity Guard](#4-dual-admin-invoicing-integrity-guard)
- [5. Injection Defense & Input Sanitization](#5-injection-defense--input-sanitization)
- [6. Media Storage Security (Cloudflare R2 Presigned URLs)](#6-media-storage-security-cloudflare-r2-presigned-urls)
- [7. Rate Limiting & Brute-Force Throttling](#7-rate-limiting--brute-force-throttling)
- [8. Security Vulnerability Register & Audit Remediation Status](#8-security-vulnerability-register--audit-remediation-status)
  - [8.1 Vulnerability Overview & Status Matrix](#81-vulnerability-overview--status-matrix)
  - [8.2 Completed & Verified Vulnerability Remediations (SEC-01 to SEC-05, SEC-13, SEC-14)](#82-completed--verified-vulnerability-remediations-sec-01-to-sec-05-sec-13-sec-14)
  - [8.3 Active Security Roadmap: Prioritized Remaining Vulnerabilities (What's Next)](#83-active-security-roadmap-prioritized-remaining-vulnerabilities-whats-next)
- [9. Related Documentation](#9-related-documentation)

---

## 1. Authentication & Token Lifecycle Management

### 1.1 Password Hashing (Argon2id)
User passwords across all platform roles (`admin`, `partner`, `driver`) are hashed using memory-hard **Argon2id** via `PasswordUtil.hash()`. Argon2id provides state-of-the-art resistance against GPU/ASIC-accelerated offline brute-force and dictionary attacks. Verification is executed exclusively via `argon2.verify(hash, password)`, with zero plaintext bypass checks.

### 1.2 Dual-Token Architecture & In-Memory Storage
- **Access Tokens**: Short-lived (15 minutes), signed with `JWT_ACCESS_SECRET`. Encodes user claims: `sub` (user ID), `role`, `company_id`, and `driver_id`. Verified statelessly on every HTTP request via `JwtAuthGuard`. Access tokens are stored purely in client runtime memory (Zustand memory store on web portals, encrypted `Expo SecureStore` on driver mobile app) rather than vulnerable browser `localStorage`.
- **Refresh Tokens (Dual-Mode Delivery & Rotation)**:
  - **Web Browsers (Admin & B2B Company Portals)**: Handled automatically via `HttpOnly`, `SameSite=Lax`, `Secure` (production) browser cookies (`admin_refreshToken`, `company_refreshToken`). Web browsers send token refresh requests (`POST /api/v1/admin/refresh` or `POST /api/v1/company/refresh`) without a body; the backend reads the refresh token from the cookie automatically. This eliminates JavaScript exposure and ensures complete immunity to XSS exfiltration.
  - **Mobile Native Applications (Driver App on iOS / Android)**: React Native and Expo native mobile runtimes do not rely on browser cookie jars. The backend returns the `refreshToken` in the JSON response payload (`data.refreshToken`) during login. The driver app securely persists it in encrypted device storage (`expo-secure-store` / `AsyncStorage`) and supplies it directly in the JSON body (`{ "refreshToken": "..." }`) when invoking `POST /api/v1/driver/refresh`.
  - **Driver Web Mode**: When running the Driver app in web browser mode (`npm run web`), the backend also issues the `driver_refreshToken` `HttpOnly` cookie, enabling automatic cookie-based rotation in addition to the JSON payload.

### 1.3 Anti-Replay Refresh Token Hashing
When a refresh token is issued, its cryptographic **SHA-256 hash** is persisted to the `refresh_tokens` database table. On token refresh:
1. The submitted refresh token's SHA-256 hash is matched against the database.
2. The old refresh token is marked as `revoked`.
3. A fresh pair of access and refresh tokens is issued (Refresh Token Rotation).
4. If an already revoked token hash is presented, all active sessions for that user account are immediately revoked to neutralize token hijacking attempts.

---

## 2. Role-Based Access Control (RBAC) & Tenant Isolation

### 2.1 Roles & Guards (Strict 3-Tier Hierarchy)
HireD enforces a strict single-tier administrative hierarchy with exactly three recognized user roles:
- **`admin`**: Platform administrators with fleet-wide management, manual dispatch, billing approval, and financial oversight rights. *(Note: The platform explicitly does not implement an intermediate `manager` role in Phase 1 MVP).*
- **`partner`**: Corporate client users restricted strictly to their company's orders, trips, and billing statements.
- **`driver`**: Fleet drivers restricted strictly to their assigned ongoing trips, document KYC queue, and personal wallet ledger.

API routes are protected using NestJS decorators and guards:
- `@UseGuards(JwtAuthGuard, RolesGuard)`
- `@Roles('admin', 'partner', 'driver')`

```text
[HTTP Request] ──► [JwtAuthGuard] ──► [RolesGuard] ──► [Tenant / Ownership Guard] ──► [Controller Handler]
                         │                   │                      │
                   Verifies Token      Matches Role            Matches Ownership
                   & Decodes Claims   ('admin' / ...)         (company_id / driver_id)
```

### 2.2 Corporate Partner Tenant Isolation
- B2B Partner queries are strictly scoped to the authenticated user's `company_id`.
- Any attempt by a corporate partner to read or modify orders, trips, or statements belonging to another company returns `404 Not Found` (preventing ID enumeration).

### 2.3 Driver Dispatch Ownership Isolation (DRV-202)
- Drivers may query only trips where `trip.driver_id === authenticated_driver_id`.
- Attempting to query another driver's trip ID returns `404 Not Found`.
- Drivers cannot access admin endpoints, company billing data, unassigned trip queues, or fleet wallet balances.

---

## 3. Driver Financial Confidentiality & Data Sanitization

To prevent price disputes, driver cherry-picking, and protect corporate margins, the backend enforces financial sanitization via `sanitizeTripForUser()` across all driver-facing endpoints:

| Data Field | Incomplete Trip (`assigned`, `ongoing`) | Completed Trip (`closed`) |
|---|---|---|
| Customer Gross Fare (`trip_amount`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Company Commission (`company_share_percent`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Driver Share Percentage (`driver_share_percent`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Client Closing OTP (`closing_otp`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Driver Payout Share (`driver_share_amount`) | 🔒 **HIDDEN / STRIPPED** | 👁️ **VISIBLE (e.g. ₹1,050.00)** |

In wallet transactions and ledger entries, descriptive strings are scrubbed of percentage calculations (e.g., `"Trip payout for #TRP-101"`, omitting raw split formulas).

---

## 4. Dual-Admin Invoicing Integrity Guard

To eliminate single-operator financial manipulation or accidental billing errors:
- Monthly B2B statements require verification from **two distinct platform administrators**.
- The `statement_verifications` table tracks both `verified_by` user IDs.
- Submitting an approval where `verified_by === creator_id` or matching an existing approval on that statement throws a `ForbiddenException` with code `SAME_ADMIN_VERIFICATION_DENIED`.

---

## 5. Injection Defense & Input Sanitization

1. **100% Parameterized SQL**: All database operations in repository classes utilize PostgreSQL positional parameter placeholders (`$1`, `$2`, `$3`). Raw SQL string concatenation is strictly prohibited across all database drivers (`pg.Pool`).
2. **Global Validation Pipe**: NestJS `ValidationPipe` runs globally with:
   - `whitelist: true`: Strips undeclared properties from request payloads.
   - `forbidNonWhitelisted: true`: Rejects payloads containing unmapped properties.
   - `transform: true`: Automatically coerces types based on TypeScript DTO decorators.

---

## 6. Media Storage Security (Cloudflare R2 Presigned URLs)

1. **Private Bucket Architecture**: Cloudflare R2 storage buckets containing driver KYC proofs, driving licenses, and biometric selfies have direct public access permanently disabled.
2. **Short-Lived Presigned URLs**: Media is uploaded and downloaded strictly through AWS S3 SDK presigned URLs with an expiration TTL of **15 minutes**.
3. **MIME Type & Size Validation**: Uploaded files are validated against allowed MIME types (`image/jpeg`, `image/png`, `application/pdf`) and capped at **10MB** maximum size (`MAX_FILE_SIZE`). Binary magic-bytes inspection is enforced before persistence.

---

## 7. Rate Limiting & Brute-Force Throttling

NestJS `@nestjs/throttler` protects sensitive endpoints:
- **Authentication Endpoints** (`/api/v1/auth/admin/login`, `/company/login`, `/driver/login`): Throttled to 5 requests per minute per IP address.
- **OTP Verification Endpoints** (`/api/v1/driver/verify-otp`, `/trips/:id/close`): Enforces a maximum of 3 verification attempts per OTP record. Once 3 attempts fail, the OTP is permanently invalidated (`status = 'expired'`).

---

## 8. Security Vulnerability Register & Audit Remediation Status

A platform-wide security audit and code evaluation identified **15 critical, high, and medium security items** across the backend API, authentication infrastructure, and web portals. Below is the official remediation tracker and roadmap.

### 8.1 Vulnerability Overview & Status Matrix

| ID | Title & Vulnerability Description | Severity | CWE / Category | Resolution Status |
|:---|:---|:---:|:---:|:---:|
| **SEC-01** | Unauthenticated Arbitrary File Upload & Path Traversal | 🔴 Critical (P0) | CWE-434 / CWE-22 | ✅ **RESOLVED** (PR #114) |
| **SEC-02** | Broken Access Control Across Core Administrative Controllers | 🔴 Critical (P0) | CWE-284 / OWASP A01 | ✅ **RESOLVED** (PR Branch) |
| **SEC-03** | Public Unauthenticated Access to Private Driver KYC Dossiers | 🔴 Critical (P0) | CWE-200 / CWE-284 | ✅ **RESOLVED** (PR #114) |
| **SEC-04** | Hardcoded Fallback JWT Secrets in Configuration | 🟡 High (P1) | CWE-798 / CWE-321 | ✅ **RESOLVED** (PR Branch) |
| **SEC-05** | Plaintext Password Hash Verification Bypass | 🟡 High (P1) | CWE-307 / CWE-347 | ✅ **RESOLVED** (PR Branch) |
| **SEC-06** | Account Takeover via Public OTP Bypass & Code Disclosure | 🟡 High (P1) | CWE-304 / CWE-287 | ⚠️ **OPEN (Roadmap P1)** |
| **SEC-07** | Broken Object-Level Authorization (BOLA/IDOR) in Companies | 🟡 High (P1) | CWE-639 / OWASP API1 | ⚠️ **OPEN (Roadmap P1)** |
| **SEC-08** | JWT Bearer Token Leakage via URL Query Parameters | 🟡 High (P1) | CWE-598 / CWE-200 | ⚠️ **OPEN (Roadmap P1)** |
| **SEC-09** | Overly Permissive CORS with Credentials in Non-Production | 🟡 High (P1) | CWE-942 / OWASP A05 | ⚠️ **OPEN (Roadmap P1)** |
| **SEC-10** | Cloud Database TLS Certificate Validation Disabled | 🟡 High (P1) | CWE-295 / CWE-319 | ⚠️ **OPEN (Roadmap P1)** |
| **SEC-11** | Internal Database Error Stack Disclosure in HTTP 500s | 🔵 Medium (P2) | CWE-209 / CWE-497 | ⚠️ **OPEN (Roadmap P2)** |
| **SEC-12** | Plaintext Verification OTPs & PII Emitted to Console Logs | 🔵 Medium (P2) | CWE-532 / CWE-359 | ⚠️ **OPEN (Roadmap P2)** |
| **SEC-13** | Insecure Token Storage in Browser `localStorage` | 🟡 High (P1) | CWE-922 / OWASP A02 | ✅ **RESOLVED** (PR #113) |
| **SEC-14** | Database & Cloud Secrets Exposure in Plaintext `.env` | 🔵 Medium (P2) | CWE-312 / CWE-522 | ✅ **RESOLVED** (Infisical) |
| **SEC-15** | HTML / Email Injection & CRLF Injection in Notification Mailers | 🔵 Medium (P2) | CWE-79 / CWE-93 | ⚠️ **OPEN (Roadmap P2)** |

---

### 8.2 Completed & Verified Vulnerability Remediations (SEC-01 to SEC-05, SEC-13, SEC-14)

#### SEC-01: Arbitrary File Upload & Path Traversal (Resolved in PR #114)
- **Files Affected**: `backend/src/modules/drivers/controller/drivers.controller.ts`
- **Remediation**: Removed `@Public()` decorator on local file streaming routes. Enforced file key sanitization stripping path traversal sequences (`../`, `..`), restricted uploads strictly to authenticated driver IDs, and validated MIME magic bytes.

#### SEC-02: Broken Access Control Across Core Administrative Controllers (Resolved)
- **Files Affected**:
  - `backend/src/modules/users/controller/users.controller.ts`
  - `backend/src/modules/payroll/controller/payroll.controller.ts`
  - `backend/src/modules/reports/controller/reports.controller.ts`
  - `backend/src/modules/invoices/controller/invoices.controller.ts`
  - `backend/src/modules/wallet/controller/wallet.controller.ts`
- **Remediation**:
  1. Enforced class-level `@Roles('admin')` on `UsersController`, `PayrollController`, and `ReportsController`.
  2. Restricted tax invoice management, bank receipt downloads, payment verifications (`verifyInvoicePayment`), and statement consolidations strictly to `@Roles('admin')`. Partitioned statements to `@Roles('admin', 'partner')`, locking out unprivileged driver accounts.
  3. Registered `RolesGuard` on `WalletController`, locking fleet-wide balance inspection and manual adjustments to `@Roles('admin')`, while drivers are strictly scoped to `@Roles('driver', 'admin')` for their personal wallet ledger.
  4. Removed all occurrences of the non-existent `manager` role across all backend controllers, decorators, and test suites.

#### SEC-03: Public Access to Private Driver KYC Dossiers (Resolved in PR #114)
- **Files Affected**: `backend/src/modules/drivers/controller/drivers.controller.ts` (`GET /api/v1/drivers/kyc/view`)
- **Remediation**: Removed `@Public()` on KYC dossier preview. Enforced `JwtAuthGuard` with identity verification ensuring drivers can only access their own dossier, while platform administrators require authenticated admin authorization.

#### SEC-04: Hardcoded Fallback JWT Secrets in Configuration (Resolved)
- **Files Affected**: `backend/src/config/jwt.config.ts`, `backend/src/config/env.config.ts`
- **Remediation**: Removed static fallback secrets (`'super_secret_access_jwt_key_hired_2026_x87q92z'` and `'super_secret_refresh_jwt_key_hired_2026_m94p51k'`). Configured strict fail-fast startup exceptions when secrets are missing in production or staging, while supplying ephemeral deterministic keys in Jest test runners.

#### SEC-05: Plaintext Password Hash Verification Bypass (Resolved)
- **Files Affected**: `backend/src/shared/utils/password.util.ts`
- **Remediation**: Removed `if (hash === password) return true;`. All password comparisons strictly invoke `argon2.verify(hash, password)`, preventing cryptographic bypass if leaked password hashes are passed directly as credentials.

#### SEC-13: Insecure Web Portal Token Storage in `localStorage` (Resolved in PR #113)
- **Files Affected**: `admin-portal/src/stores/authStore.ts`, `b2b-portal/src/stores/authStore.ts`
- **Remediation**: Eliminated persistent storage of access tokens in browser `localStorage` to mitigate XSS exfiltration risks. Access tokens are held exclusively in JavaScript memory (Zustand state); refresh tokens are delivered via `HttpOnly`, `SameSite=Strict`, `Secure` cookies with automated background rotation.

#### SEC-14: Database & Cloud Secrets Exposure in Plaintext `.env` (Resolved via Infisical)
- **Files Affected**: Monorepo configuration & deployment environments
- **Remediation**: Migrated database credentials, Cloudflare R2 tokens, and SMTP credentials to Infisical dynamic secret injection (`infisical run`). Local and production environments no longer check in or persist plaintext credentials.

---

### 8.3 Active Security Roadmap: Prioritized Remaining Vulnerabilities (What's Next)

The following vulnerabilities represent the next prioritized phase of security hardening across the platform:

```mermaid
flowchart TD
    subgraph P1["High Priority (P1) - Next Sprints"]
        S6["SEC-06: OTP Bypass & Disclosure"] -->|Disable bypass in non-local & mask payloads| R6["Auth Hardening"]
        S7["SEC-07: BOLA / IDOR in Companies"] -->|Validate req.user.company_id === param.id| R7["Tenant Isolation"]
        S8["SEC-08: JWT in URL Query Params"] -->|Enforce Bearer header only| R8["Credential Protection"]
        S9["SEC-09: Permissive CORS with Credentials"] -->|Enforce strict domain whitelist| R9["Network Security"]
        S10["SEC-10: Database TLS Disabled"] -->|Enable rejectUnauthorized: true with CA| R10["Transport Security"]
    end

    subgraph P2["Medium Priority (P2) - Hygiene & Injection Defenses"]
        S11["SEC-11: Database Error Stack Disclosure"] -->|Sanitize 500 JSON bodies| R11["Info Disclosure"]
        S12["SEC-12: Plaintext OTP in Console Logs"] -->|Mask OTP digits & redact PII| R12["Log Hygiene"]
        S15["SEC-15: HTML & CRLF Injection in Mailer"] -->|Entity encode HTML & regex phone| R15["Input Validation"]
    end
```

---

#### 🟡 High Severity (P1) — Next Immediate Sprints

##### SEC-06: Account Takeover via Public OTP Bypass & Code Disclosure
- **Component**: Authentication APIs (`backend/src/modules/auth/controller/auth.controller.ts`, `backend/src/modules/settings/service/settings.service.ts`)
- **Vulnerability**:
  The public endpoints `/api/v1/company/auth-settings`, `/forgot-password`, and `/verify-otp` return `{ demoOtp, bypass: true }` and error messages disclosing the active bypass OTP code:
  `Invalid code. Admin verification bypass is active; enter code: ${allowedCode}`.
- **Operational Risk**:
  An external attacker can query the public endpoint, read the demo OTP, and reset company or driver passwords, taking over arbitrary accounts.
- **Remediation Plan**:
  1. Enforce strict environment guards: when `NODE_ENV === 'production'` or `NODE_ENV === 'staging'`, reject bypass settings and require live delivery.
  2. Strip all `demoOtp` and `bypass` boolean indicators from public JSON API responses.

---

##### SEC-07: Broken Object-Level Authorization (BOLA / IDOR) in Companies Module
- **Component**: Enterprise Company Controller (`backend/src/modules/companies/controller/companies.controller.ts`)
- **Vulnerability**:
  - `GET /api/v1/companies/:id`: Permits role `'partner'` but does not verify that `:id === req.user.company_id`.
  - `GET /api/v1/companies/:id/documents/:documentId/download`: Allows any company user to download documents without company ownership verification.
- **Operational Risk**:
  A corporate partner can inspect proprietary revenue share splits, contract agreements, GST certificates, and tax filings of competing enterprise clients.
- **Remediation Plan**:
  Enforce tenant isolation in controller handlers or a custom guard:
  ```typescript
  if (user.role === 'partner' && user.company_id !== id) {
    throw new ForbiddenException({
      code: ERROR_CODES.FORBIDDEN,
      message: 'Access denied: Company profile belongs to another tenant.',
    });
  }
  ```

---

##### SEC-08: JWT Bearer Token Leakage via URL Query Parameters
- **Component**: Passport JWT Strategy (`backend/src/modules/auth/jwt.strategy.ts`)
- **Vulnerability**:
  Extracts tokens via `ExtractJwt.fromUrlQueryParameter('token')`.
- **Operational Risk**:
  Tokens passed in URL query strings (`?token=...`) are recorded in browser histories, proxy access logs, web server logs, and third-party `Referer` request headers (CWE-598).
- **Remediation Plan**:
  Remove `fromUrlQueryParameter('token')` and enforce `ExtractJwt.fromAuthHeaderAsBearerToken()` exclusively.

---

##### SEC-09: Overly Permissive CORS with Credentials in Non-Production
- **Component**: Application Security Config (`backend/src/config/app.config.ts`, `backend/src/main.ts`)
- **Vulnerability**:
  When `nodeEnv !== 'production'`, the CORS policy defaults to `origin: true` combined with `credentials: true`.
- **Operational Risk**:
  The backend reflects arbitrary Origin headers from any requesting website. If an admin or partner visits a malicious webpage while authenticated, that page can execute authenticated cross-origin requests.
- **Remediation Plan**:
  Enforce an explicit origin whitelist across all deployment environments (e.g., localhost ports, internal staging domains) and never permit wildcard/reflected origins with credentials enabled.

---

##### SEC-10: Database TLS Certificate Validation Disabled
- **Component**: Database Client Configuration (`backend/src/config/database.config.ts`)
- **Vulnerability**:
  Sets `ssl: { rejectUnauthorized: false }` for cloud databases (Neon/Postgres).
- **Operational Risk**:
  Disables TLS server certificate chain verification, leaving database network connections vulnerable to Man-in-the-Middle (MitM) eavesdropping or spoofing.
- **Remediation Plan**:
  Bundle trusted CA roots (or system certificates) and enforce `rejectUnauthorized: true`.

---

#### 🔵 Medium Severity (P2) — Information Disclosure & Input Validation Hygiene

##### SEC-11: Internal Database Error Stack Disclosure in HTTP 500 Responses
- **Component**: Global Exception Filter (`backend/src/shared/filters/http-exception.filter.ts`)
- **Vulnerability**:
  When handling unhandled errors (`exception instanceof Error`), sets `message = exception.message` and returns it directly in the HTTP 500 JSON response body.
- **Operational Risk**:
  PostgreSQL driver syntax errors, table names, constraint definitions, and database server paths are exposed to end users (CWE-209).
- **Remediation Plan**:
  In non-development environments, return a generic error payload:
  ```typescript
  message: this.isProduction ? 'An unexpected internal error occurred. Please contact support.' : exception.message;
  ```
  while continuing to record the full error and stack trace in internal logger streams.

---

##### SEC-12: Plaintext Verification OTP Codes & PII Emitted to Console Logs
- **Component**: Notification Subsystem (`backend/src/shared/mail/mail.service.ts` at `logConsoleOtp`, `backend/src/shared/sms/`)
- **Vulnerability**:
  Prints complete unmasked 6-digit verification OTP codes and email addresses to `console.log` / `this.logger.log`.
- **Operational Risk**:
  Centralized log aggregation tools (Datadog, AWS CloudWatch, Papertrail) store and index raw authentication credentials in plaintext.
- **Remediation Plan**:
  Mask OTP digits in logs (`***${otp.slice(-2)}`) and redact personal identifiable information (PII) before logging in non-local environments.

---

##### SEC-15: HTML / Email Injection & CRLF Injection in Notification Templates
- **Component**: Mail Service (`backend/src/shared/mail/mail.service.ts`) & Orders DTOs (`backend/src/modules/orders/validation/orders.dto.ts`)
- **Vulnerability**:
  1. Customer locations (`pickupLocation`, `dropLocation`) and free-text notes are interpolated directly into HTML email templates without entity escaping.
  2. Phone number fields lack regex format validation (allowing arbitrary strings up to 20 characters and potential newline characters).
- **Operational Risk**:
  Stored HTML/markup injection in customer transaction emails; potential email header splitting via CRLF control characters (`\r\n`).
- **Remediation Plan**:
  1. HTML-encode all dynamic variables inserted into HTML emails (`<td style="...">${escapeHtml(details.pickupLocation)}</td>`).
  2. Add regex validation to phone DTOs: `@Matches(/^\+?[0-9\s-]{10,15}$/, { message: 'Invalid phone format' })`.
  3. Strip control characters (`\r`, `\n`) from single-line text inputs.

---

## 9. Related Documentation

- 📖 **[API Documentation](api-documentation.md)**: Endpoints catalogue and authentication headers.
- 📖 **[Known Issues Register](known-issues.md)**: Comprehensive defect tracker, UI/UX polish items, and architectural limits.
- 📖 **[Database Documentation](database.md)**: Tables, constraints, and audit logs.
- 📖 **[Architecture Guidelines](architecture.md)**: Monolith design and security layers.
- 📖 **[Financial Privacy Rules](../.agents/rules/financial-privacy.md)**: Exact code rules for data masking.
