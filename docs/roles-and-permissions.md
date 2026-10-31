# 🛡️ HireD Roles & Permissions Guide

This document defines the Role-Based Access Control (RBAC) architecture, data isolation rules, permission matrices, and dual-admin verification safeguards for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. User Roles Overview](#1-user-roles-overview)
- [2. Canonical Role Definitions](#2-canonical-role-definitions)
- [3. Permission Matrix by Domain Module](#3-permission-matrix-by-domain-module)
- [4. Data Ownership & Tenant Isolation Rules](#4-data-ownership--tenant-isolation-rules)
- [5. Dual-Admin Invoicing Verification Safeguards](#5-dual-admin-invoicing-verification-safeguards)
- [6. Phase 1 Scope Clarifications & Exclusions](#6-phase-1-scope-clarifications--exclusions)
- [7. Related Documentation](#7-related-documentation)

---

## 1. User Roles Overview

HireD Phase 1 enforces a strict, centralized **3-tier role architecture**. Every authenticated user belongs to exactly one canonical role:

```text
┌────────────────────────────────────────────────────────┐
│                   HireD Platform Roles                  │
├────────────────────┬──────────────────┬────────────────┤
│      'admin'       │    'partner'     │    'driver'    │
│  (Platform Admins) │  (B2B Corporate) │(Fleet Drivers) │
└────────────────────┴──────────────────┴────────────────┘
```

> [!IMPORTANT]
> **Strict 3-Tier Model**: The system recognizes strictly `admin`, `partner`, and `driver`. Fictitious or legacy roles such as `manager` do not exist in HireD Phase 1.

---

## 2. Canonical Role Definitions

### 1. `admin` (Platform Administrator)
- **Primary Surface**: Admin Control Web Portal (`http://localhost:5173`).
- **Scope**: Full operational oversight across all companies, drivers, orders, trips, financial ledgers, and audit logs.
- **Equality of Access**: Phase 1 does not define sub-tiers or permission hierarchies among administrators. All `admin` accounts have identical permissions.
- **Dual-Verification Requirement**: At least two distinct `admin` accounts must exist in the platform to satisfy two-person verification for monthly corporate statements.

### 2. `partner` (B2B Corporate Partner)
- **Primary Surface**: B2B Corporate Partner Web Portal (`http://localhost:5174`).
- **Scope**: Strictly restricted to their own company's transport orders, ongoing trip dispatches, delivery completion OTPs, trip reports, and published monthly billing statements.
- **Tenant Isolation**: Partners cannot view, query, or mutate data belonging to other partner companies or internal driver wallet accounts.

### 3. `driver` (Commercial Fleet Driver)
- **Primary Surface**: Driver Cross-Platform Mobile Application (`http://localhost:8081` / Android / iOS).
- **Scope**: Strictly restricted to their own assigned dispatches, onboarding KYC documents, duty roster availability, logged en-route expenses, delivery completion OTP submission, and digital wallet earnings ledger.
- **Confidential Margins**: Drivers see only their designated driver payout amount (e.g., 30% of fare). Corporate pricing, client fares, and partner commercial margins remain strictly confidential.

---

## 3. Permission Matrix by Domain Module

| Module / Operation | Admin (`admin`) | B2B Partner (`partner`) | Driver (`driver`) |
|---|:---:|:---:|:---:|
| **Authentication & Profile** |
| Login & Token Refresh | ✅ | ✅ | ✅ |
| Update Own Profile / Password | ✅ | ✅ (Company Profile) | ✅ (Driver Profile) |
| **Driver Onboarding & KYC** |
| Submit Multi-Step KYC Steps (1–5) | ❌ | ❌ | ✅ (Own KYC) |
| Review KYC Queue & Approve/Reject | ✅ | ❌ | ❌ |
| View Driver Dossier & R2 Documents | ✅ | ❌ | ✅ (Own Docs) |
| **Transport Orders** |
| Create Transport Order | ✅ (Offline orders) | ✅ (Own company) | ❌ |
| Accept or Reject Order | ✅ | ❌ | ❌ |
| Cancel Order (before acceptance) | ✅ | ✅ (Own pending order) | ❌ |
| View Order List & Details | ✅ (All orders) | ✅ (Own orders) | ❌ |
| **Trips & Live Dispatch** |
| Assign Driver to Trip | ✅ | ❌ | ❌ |
| Live Trip Tracking & Status | ✅ (All trips) | ✅ (Own trips) | ✅ (Assigned trips) |
| Start Trip (Selfie Verification) | ❌ | ❌ | ✅ (Assigned trip) |
| Log En-Route Expenses | ❌ | ❌ | ✅ (Assigned trip) |
| View Closing OTP | ✅ | ✅ (Destination receiver) | ❌ (Cannot view before closure) |
| Close Trip with OTP Submission | ❌ | ❌ | ✅ (Assigned trip) |
| Reassign Driver (Emergency) | ✅ | ❌ | ❌ |
| **Wallet & Payouts** |
| View Wallet Balance & Ledger | ✅ (All drivers) | ❌ | ✅ (Own wallet only) |
| Manual Wallet Adjustment | ✅ (Audit logged) | ❌ | ❌ |
| Request Payout / Withdrawal | ❌ (Display-only) | ❌ | ❌ (Display-only) |
| **Billing & Invoicing** |
| Generate Statement Draft | ✅ | ❌ | ❌ |
| First Admin Sign-Off | ✅ (Admin 1) | ❌ | ❌ |
| Second Admin Sign-Off | ✅ (Admin 2 != Admin 1) | ❌ | ❌ |
| Publish Statement | ✅ | ❌ | ❌ |
| View Published Statements | ✅ (All companies) | ✅ (Own company) | ❌ |
| **System Settings & Audit** |
| Toggle Driver Signup OTP Bypass | ✅ | ❌ | ❌ |
| View Immutable Audit Trail | ✅ | ❌ | ❌ |

---

## 4. Data Ownership & Tenant Isolation Rules

The HireD backend enforces strict isolation at the database repository and query layer:

1. **Company Isolation (`company_id`)**:
   - Every `partner` user is associated with an immutable `company_id` on the `users` table.
   - All B2B controller queries enforce `WHERE company_id = :userCompanyId` derived from the validated JWT claims.
   - Any attempt by a partner to access another company's resource ID returns `403 Forbidden` or `404 Not Found`.

2. **Driver Isolation (`driver_id`)**:
   - Every `driver` user is associated with an immutable `driver_id` on the `drivers` table.
   - Mobile endpoints enforce that `trips`, `wallets`, and `documents` match the authenticated driver's ID.

3. **Driver Payout Confidentiality**:
   - When a trip is returned to a driver, the corporate commercial fare (`fare_amount`, `company_share_amount`) is masked or omitted.
   - Only `driver_share_amount` is exposed to the driver application.

---

## 5. Dual-Admin Invoicing Verification Safeguards

To prevent unilateral financial settlement errors or fraud, monthly corporate statements require **Dual-Admin Verification**:

```text
[Admin 1] Creates Statement ────────► Status: 'draft'
             │
             ▼
[Admin 1] Submits 1st Sign-Off ─────► Status: 'pending_verification'
                                      (created_by = Admin 1)
             │
             ▼
[Admin 2] Submits 2nd Sign-Off ─────► Status: 'verified'
                                      (verified_by = Admin 2, Admin 2 != Admin 1)
             │
             ▼
[Finance Admin] Publishes ──────────► Status: 'published'
                                      (Visible to B2B Partner Portal)
```

- The backend strictly enforces `created_by != verified_by`. If the same administrator attempts to verify their own statement draft, the backend throws an `UNAUTHORIZED_SIGNATURE` exception (`400 Bad Request`).
- Published statements are frozen and can never be mutated.

---

## 6. Phase 1 Scope Clarifications & Exclusions

In alignment with the verified HireD Phase 1 PRD:

- **No Admin Tiers**: All Admin accounts possess identical capabilities.
- **No In-App Driver Trip Acceptance Gate**: Drivers cannot accept or reject assigned trips; dispatches are assigned directly by Administrators.
- **No In-App B2B Payment Gateway**: Partner companies settle invoices with HireD outside the platform (via bank transfer/NEFT/RTGS).
- **Display-Only Driver Wallet**: Drivers track wallet earnings and ledger credits inside the app; manual withdrawals are handled through bank payroll settlements outside the app.

---

## 7. Related Documentation

- 📖 [System Architecture](architecture.md)
- 📖 [REST API Documentation](api-documentation.md)
- 📖 [Operational Workflows](workflows.md)
- 📖 [Security Guide](security.md)
