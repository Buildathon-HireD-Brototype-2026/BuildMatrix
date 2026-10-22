# 🛡️ HireD Security Architecture & Data Protection Guidelines

This document details the security model, cryptographic controls, Role-Based Access Control (RBAC), tenant data isolation, and threat mitigation standards implemented across the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Authentication & Token Lifecycle Management](#1-authentication--token-lifecycle-management)
  - [1.1 Password Hashing (Argon2id)](#11-password-hashing-argon2id)
  - [1.2 Dual-Token Architecture & Rotation](#12-dual-token-architecture--rotation)
  - [1.3 Anti-Replay Refresh Token Hashing](#13-anti-replay-refresh-token-hashing)
- [2. Role-Based Access Control (RBAC) & Tenant Isolation](#2-role-based-access-control-rbac--tenant-isolation)
  - [2.1 Roles & Guards](#21-roles--guards)
  - [2.2 Corporate Partner Tenant Isolation](#22-corporate-partner-tenant-isolation)
  - [2.3 Driver Dispatch Ownership Isolation (DRV-202)](#23-driver-dispatch-ownership-isolation-drv-202)
- [3. Driver Financial Confidentiality & Data Sanitization](#3-driver-financial-confidentiality--data-sanitization)
- [4. Dual-Admin Invoicing Integrity Guard](#4-dual-admin-invoicing-integrity-guard)
- [5. Injection Defense & Input Sanitization](#5-injection-defense--input-sanitization)
- [6. Media Storage Security (Cloudflare R2 Presigned URLs)](#6-media-storage-security-cloudflare-r2-presigned-urls)
- [7. Rate Limiting & Brute-Force Throttling](#7-rate-limiting--brute-force-throttling)
- [8. Related Documentation](#8-related-documentation)

---

## 1. Authentication & Token Lifecycle Management

### 1.1 Password Hashing (Argon2id)
User passwords across all roles (`admin`, `partner`, `driver`) are hashed using **Argon2id** (with automated fallback to bcrypt if native binaries are unsupported). Argon2id provides memory-hard resistance against GPU-accelerated brute-force and dictionary attacks.

### 1.2 Dual-Token Architecture & Rotation
- **Access Tokens**: Short-lived (15 minutes), signed with `JWT_ACCESS_SECRET`. Encodes user claims: `sub` (user ID), `role`, `company_id`, and `driver_id`. Verified statelessly on every HTTP request via `JwtAuthGuard`.
- **Refresh Tokens**: Long-lived (7 days), signed with `JWT_REFRESH_SECRET`. Stored securely in client storage (encrypted `Expo SecureStore` on mobile, HTTP-only cookie or memory on web).

### 1.3 Anti-Replay Refresh Token Hashing
When a refresh token is issued, its cryptographic **SHA-256 hash** is persisted to the `refresh_tokens` database table. On token refresh:
1. The submitted refresh token's SHA-256 hash is matched against the database.
2. The old refresh token is marked as `revoked`.
3. A fresh pair of access and refresh tokens is issued (Refresh Token Rotation).
4. If an already revoked token hash is presented, all sessions for that user account are immediately revoked to prevent token hijacking.

---

## 2. Role-Based Access Control (RBAC) & Tenant Isolation

### 2.1 Roles & Guards
API routes are protected using NestJS decorators and guards:
- `@UseGuards(JwtAuthGuard, RolesGuard)`
- `@Roles('admin', 'partner', 'driver')`

```text
[HTTP Request] ──► [JwtAuthGuard] ──► [RolesGuard] ──► [Tenant / Ownership Guard] ──► [Controller Handler]
                         │                   │                      │
                   Verifies Token      Matches Role            Matches Ownership
                   & Decodes Claims    ('admin' / ...)        (company_id / driver_id)
```

### 2.2 Corporate Partner Tenant Isolation
- B2B Partner queries are strictly scoped to the authenticated user's `company_id`.
- Any attempt by a corporate partner to read or modify orders, trips, or statements belonging to another company returns `404 Not Found` (preventing ID enumeration).

### 2.3 Driver Dispatch Ownership Isolation (DRV-202)
- Drivers may query only trips where `trip.driver_id === authenticated_driver_id`.
- Attempting to query another driver's trip ID returns `404 Not Found`.
- Drivers cannot access admin endpoints, company billing data, or unassigned trip queues.

---

## 3. Driver Financial Confidentiality & Data Sanitization

To prevent price disputes, driver cherry-picking, and protect corporate margins, the backend enforces financial sanitization via `sanitizeTripForUser()` across all driver-facing endpoints:

| Data Field | Incomplete Trip (`assigned`, `ongoing`) | Completed Trip (`completed`) |
|---|---|---|
| Customer Gross Fare (`trip_amount`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Company Commission (`company_share_percent`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Driver Share Percentage (`driver_share_percent`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Client Closing OTP (`closing_otp`) | 🔒 **HIDDEN / STRIPPED** | 🔒 **HIDDEN / STRIPPED** |
| Driver Payout Share (`driver_share_amount`) | 🔒 **HIDDEN / STRIPPED** | 👁️ **VISIBLE (e.g. ₹1,500.00)** |

In wallet transactions and ledger entries, descriptive strings are scrubbed of percentage calculations (e.g., `"Trip payout for #TRP-101"`, omitting raw commission formulas).

---

## 4. Dual-Admin Invoicing Integrity Guard

To eliminate single-operator financial manipulation or accidental billing errors:
- Monthly B2B statements require approval from **two distinct platform administrators**.
- The `statement_verifications` table tracks both `verified_by` user IDs.
- Submitting an approval where `verified_by === creator_id` or matching an existing approval on that statement throws a `ForbiddenException` with code `SAME_ADMIN_VERIFICATION_DENIED`.

---

## 5. Injection Defense & Input Sanitization

1. **100% Parameterized SQL**: All database operations in repository classes utilize PostgreSQL positional parameter placeholders (`$1`, `$2`, `$3`). Raw SQL string concatenation is strictly prohibited.
2. **Global Validation Pipe**: NestJS `ValidationPipe` runs globally with:
   - `whitelist: true`: Strips undeclared properties from request payloads.
   - `forbidNonWhitelisted: true`: Rejects payloads containing unmapped properties.
   - `transform: true`: Automatically coerces types based on TypeScript DTO decorators.

---

## 6. Media Storage Security (Cloudflare R2 Presigned URLs)

1. **Private Bucket Architecture**: Cloudflare R2 storage buckets containing driver KYC proofs, driving licenses, and biometric selfies have direct public access permanently disabled.
2. **Short-Lived Presigned URLs**: Media is uploaded and downloaded strictly through AWS S3 SDK presigned URLs with an expiration TTL of **15 minutes**.
3. **MIME Type & Size Validation**: Uploaded files are validated against allowed MIME types (`image/jpeg`, `image/png`, `application/pdf`) and capped at **5MB** maximum size (`MAX_FILE_SIZE`).

---

## 7. Rate Limiting & Brute-Force Throttling

NestJS `@nestjs/throttler` protects sensitive endpoints:
- **Authentication Endpoints** (`/api/v1/auth/admin/login`, `/company/login`, `/driver/login`): Throttled to 5 requests per minute per IP address.
- **OTP Verification Endpoints** (`/api/v1/driver/verify-otp`, `/trips/:id/close`): Enforces a maximum of 3 verification attempts per OTP record. Once 3 attempts fail, the OTP is permanently invalidated (`status = 'expired'`).

---

## 8. Related Documentation

- 📖 **[API Documentation](api-documentation.md)**: Endpoints catalogue and authentication headers.
- 📖 **[Database Documentation](database.md)**: Tables, constraints, and audit logs.
- 📖 **[Architecture Guidelines](architecture.md)**: Monolith design and security layers.
- 📖 **[Financial Privacy Rules](../.agents/rules/financial-privacy.md)**: Exact code rules for data masking.
