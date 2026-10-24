# 🚚 HireD TMS — RESTful API Documentation & Endpoint Specification

The **HireD Backend API** is an enterprise-grade Modular Monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL**.

- **Base URL (Local)**: `http://localhost:5000/api/v1`
- **Interactive Swagger Documentation**: `http://localhost:5000/api/docs`
- **Authentication Scheme**: Bearer JSON Web Tokens (`Authorization: Bearer <access_token>`)
- **Standard Protocol**: HTTPS / HTTP 1.1 JSON with uniform response envelopes

---

## 📑 Table of Contents

- [1. Standard API Conventions & Envelopes](#1-standard-api-conventions--envelopes)
- [2. System Health & Diagnostics](#2-system-health--diagnostics)
- [3. System Settings & OTP Controls](#3-system-settings--otp-controls)
- [4. Authentication & Identity Management](#4-authentication--identity-management)
  - [4.1 Platform Administrator Authentication](#41-platform-administrator-authentication)
  - [4.2 B2B Enterprise Partner Authentication](#42-b2b-enterprise-partner-authentication)
  - [4.3 Commercial Driver Authentication & OTP Registration](#43-commercial-driver-authentication--otp-registration)
  - [4.4 Token Refresh & Session Termination](#44-token-refresh--session-termination)
- [5. Companies & Enterprise B2B Accounts](#5-companies--enterprise-b2b-accounts)
- [6. Commercial Drivers & KYC Compliance](#6-commercial-drivers--kyc-compliance)
  - [6.1 Driver Self-Service KYC Dossier](#61-driver-self-service-kyc-dossier)
  - [6.2 Driver Availability & Shift Scheduling](#62-driver-availability--shift-scheduling)
  - [6.3 Admin Driver & KYC Compliance Inspection](#63-admin-driver--kyc-compliance-inspection)
- [7. Transport Orders Lifecycle](#7-transport-orders-lifecycle)
  - [7.1 Corporate Partner Orders (B2B Portal)](#71-corporate-partner-orders-b2b-portal)
  - [7.2 Admin Dispatch Orders Management](#72-admin-dispatch-orders-management)
- [8. Active Trips & Transit Execution](#8-active-trips--transit-execution)
- [9. Operational Trip Expenses](#9-operational-trip-expenses)
- [10. Driver Digital Wallet & Transaction Ledger](#10-driver-digital-wallet--transaction-ledger)
- [11. Settlement Payroll & Revenue Split](#11-settlement-payroll--revenue-split)
- [12. Corporate Invoicing & Dual-Admin Verification](#12-corporate-invoicing--dual-admin-verification)
- [13. Geolocation, Pincode & Places Proxy](#13-geolocation-pincode--places-proxy)
- [14. Executive Reports & Fleet Metrics](#14-executive-reports--fleet-metrics)
- [15. Dynamic OTP Engine](#15-dynamic-otp-engine)

---

## 1. Standard API Conventions & Envelopes

Every endpoint returns a standardized JSON envelope wrapped by the global `TransformInterceptor` or handled by `HttpExceptionFilter`.

### Success Response Envelope (`HTTP 200 / 201`)

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

### Error Response Envelope (`HTTP 4xx / 5xx`)

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Descriptive error message explaining the failure condition"
  }
}
```

### Common HTTP Status Codes & Error Codes

| Status | Code | Meaning |
|---|---|---|
| `200 OK` | — | Request succeeded, response contains payload. |
| `201 Created` | — | Resource successfully created. |
| `400 Bad Request` | `VALIDATION_ERROR`, `INVALID_OTP` | Malformed body, failed DTO validation, or incorrect OTP. |
| `401 Unauthorized` | `UNAUTHORIZED`, `TOKEN_EXPIRED` | Missing, invalid, or expired JWT bearer token. |
| `403 Forbidden` | `FORBIDDEN`, `SAME_ADMIN_VERIFICATION_DENIED` | Role not permitted, cross-tenant violation, or identical admin verification attempt. |
| `404 Not Found` | `NOT_FOUND` | Target entity does not exist or belongs to another tenant. |
| `409 Conflict` | `DUPLICATE_ENTRY`, `COMPANY_EMAIL_EXISTS` | Uniqueness constraint violation (e.g., driver phone or company email). |
| `500 Server Error` | `INTERNAL_SERVER_ERROR` | Unhandled server exception. |

---

## 2. System Health & Diagnostics

Mounted under: `/api/v1/health`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/health` | Public | **Service Health Check**: Returns backend operational status, uptime, database connectivity, and timestamp. |

---

## 3. System Settings & OTP Controls

Mounted under: `/api/v1/admin/settings` and `/api/v1/driver/auth-settings`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/driver/auth-settings` | Public | **Driver Auth Config**: Returns whether OTP bypass mode is enabled and the active demo OTP code if active. |
| `GET` | `/admin/settings` | Admin | **All System Settings**: Retrieves full key-value platform configuration dictionary. |
| `PATCH` | `/admin/settings/driver-auth` | Admin | **Toggle Driver OTP Mode**: Updates `driver_signup_bypass_otp` (`true`/`false`) and `driver_signup_demo_otp` (e.g. `123456`). |

---

## 4. Authentication & Identity Management

### 4.1 Platform Administrator Authentication

Mounted under: `/api/v1/admin`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `POST` | `/admin/login` | Public | **Admin Login**: Authenticates administrators via email and password. Returns JWT access token and sets HTTP-only refresh token. |
| `POST` | `/admin/refresh` | Public | **Admin Token Refresh**: Rotates refresh token and generates a new access token. |
| `POST` | `/admin/logout` | Authenticated | **Admin Logout**: Revokes active refresh token and invalidates session. |
| `GET` | `/admin/profile` | Admin | **Admin Profile**: Retrieves authenticated administrator's profile information. |

### 4.2 B2B Enterprise Partner Authentication

Mounted under: `/api/v1/company`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `POST` | `/company/login` | Public | **Partner Login**: Authenticates enterprise client via email and password. |
| `POST` | `/company/forgot-password` | Public | **Forgot Password**: Generates and emails a 6-digit password reset OTP (returns generic confirmation). |
| `POST` | `/company/reset-password` | Public | **Reset Password**: Validates 6-digit OTP and applies the new corporate password. |
| `POST` | `/company/refresh` | Public | **Partner Token Refresh**: Rotates partner JWT access token. |
| `POST` | `/company/logout` | Authenticated | **Partner Logout**: Revokes active partner refresh token. |
| `GET` | `/company/profile` | Partner | **Company Profile**: Returns company name, address, verified status, contact details, and assigned split rates. |
| `PATCH` | `/company/profile` | Partner | **Update Company Profile**: Updates contact person, phone, and address details. |
| `GET` | `/company/dashboard` | Partner | **Partner Dashboard**: Aggregates order count, in-transit dispatches, and recent spending. |
| `GET` | `/company/documents` | Partner | **Company Documents**: Lists uploaded compliance documents (GSTIN, Incorporation, PAN). |
| `POST` | `/company/documents` | Partner | **Upload Document**: Uploads corporate registration document metadata and file. |
| `DELETE` | `/company/documents/:documentId` | Partner | **Delete Document**: Removes an unverified company document. |
| `GET` | `/company/documents/:documentId/download` | Partner | **Download Link**: Generates a secure, short-lived presigned download URL. |
| `POST` | `/company/submit-review` | Partner | **Submit for Review**: Transitions company onboarding status to `under_review` for admin approval. |

### 4.3 Commercial Driver Authentication & OTP Registration

Mounted under: `/api/v1/driver`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/driver/check-phone` | Public | **Check Phone Registration**: Checks whether a 10-digit mobile phone number is already registered. |
| `POST` | `/driver/send-otp` | Public | **Send Driver Signup OTP**: Dispatches 6-digit verification code via SMS (or returns demo OTP in bypass mode). |
| `POST` | `/driver/verify-otp` | Public | **Verify Driver OTP**: Validates entered 6-digit code for phone registration. |
| `POST` | `/driver/login` | Public | **Driver Login**: Authenticates driver using normalized 10-digit phone number and password. |
| `POST` | `/driver/register` | Public | **Driver Registration**: Creates new driver user and baseline profile after phone verification. |
| `POST` | `/driver/refresh` | Public | **Driver Token Refresh**: Issues fresh JWT access token via refresh token. |
| `POST` | `/driver/logout` | Authenticated | **Driver Logout**: Revokes driver mobile session. |
| `GET` | `/driver/profile` | Driver | **Driver Profile**: Returns personal information, license status, KYC onboarding step, and account state. |
| `PATCH` | `/driver/profile` | Driver | **Update Driver Profile**: Modifies non-KYC driver contact details. |

### 4.4 Token Refresh & Session Termination

Mounted under: `/api/v1/auth`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `POST` | `/auth/refresh-token` | Public | **Unified Token Refresh**: Rotates access token for any valid role using SHA-256 hashed refresh tokens. |

---

## 5. Companies & Enterprise B2B Accounts

Mounted under: `/api/v1/companies` and `/api/v1/admin/companies`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/companies` | Admin | **List Companies**: Lists all enterprise partners with onboarding statuses and active split percentages. |
| `GET` | `/companies/:id` | Admin, Partner | **Company Details**: Retrieves company record, address, contact information, and split configuration. |
| `POST` | `/companies` | Admin | **Create Company**: Enrolls a new B2B client (`driver_share_percent` + `company_share_percent` = 100). Company email must be unique. |
| `PATCH` | `/companies/:id` | Admin | **Update Company**: Edits company name, contact info, or physical address. |
| `DELETE` | `/companies/:id` | Admin | **Deactivate Company**: Soft-deactivates company and revokes all active partner refresh tokens. |
| `PATCH` | `/companies/:id/split` | Admin | **Update Revenue Split**: Changes driver/company percentage split (applies strictly to future closed trips). |
| `POST` | `/companies/:id/verify` | Admin | **Approve Company**: Marks company status as `active` after inspecting compliance documents. |
| `POST` | `/companies/:id/block` | Admin | **Suspend Company**: Sets status to `suspended` and halts order creation. |
| `POST` | `/companies/:id/allow` | Admin | **Restore Company**: Restores status to `active`. |
| `GET` | `/companies/:id/documents` | Admin | **List Documents**: Inspects all uploaded registration and tax compliance files. |
| `PATCH` | `/companies/:id/documents/:documentId/status` | Admin | **Verify Document**: Updates status to `verified` or `rejected` with review notes. |
| `GET` | `/companies/:id/documents/:documentId/download` | Admin | **Download Document**: Generates short-lived presigned URL for document preview. |

---

## 6. Commercial Drivers & KYC Compliance

Mounted under: `/api/v1/drivers` and `/api/v1/admin/drivers`

### 6.1 Driver Self-Service KYC Dossier

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/drivers/kyc/state` | Driver | **KYC Progress**: Returns current step index (1–5), submission status, and rejection feedback if applicable. |
| `GET` | `/drivers/kyc/view` | Driver | **Inspect Dossier**: Retrieves all saved personal, license, identity, and nominee details. |
| `POST` | `/drivers/kyc/upload-url` | Driver | **Presigned Upload URL**: Generates Cloudflare R2 presigned upload URL for direct media upload. |
| `PUT` | `/drivers/kyc/local-upload` | Driver | **Fallback File Upload**: Direct multipart file upload when Cloudflare R2 is in simulated mode. |
| `POST` | `/drivers/kyc/step/personal` | Driver | **Step 1 — Personal Details**: Submits DOB, gender, physical address, and PIN code. |
| `POST` | `/drivers/kyc/step/selfie` | Driver | **Step 1b — Face Selfie**: Saves driver onboarding face verification selfie URL. |
| `POST` | `/drivers/kyc/step/document/:type` | Driver | **Steps 2, 3, 4 — Documents**: Submits DL, Aadhaar, or PAN front/back images, document number, and expiry. |
| `POST` | `/drivers/kyc/step/nominee` | Driver | **Step 5 — Nominee Details**: Registers emergency nominee name, relationship, contact phone, and ID proof. |
| `POST` | `/drivers/kyc/submit` | Driver | **Submit Dossier**: Validates all 5 steps and transitions driver status to `under_review`. |
| `GET` | `/drivers/kyc/pincode/:pincode` | Driver | **Postal PIN Code Lookup**: Resolves Indian postal PIN code to city, district, and state. |
| `POST` | `/drivers/push-token` | Driver | **Register Push Token**: Saves Expo Push Notification token (`ExponentPushToken[...]`). |

### 6.2 Driver Availability & Shift Scheduling

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/drivers/availability` | Driver | **My Shift Slots**: Lists upcoming scheduled working shifts and online/offline availability dates. |
| `POST` | `/drivers/availability` | Driver | **Add Shift Slot**: Creates a new available work slot (`date`, `start_time`, `end_time`). |
| `PUT` | `/drivers/availability/:id` | Driver | **Update Shift**: Edits an existing availability slot. |
| `DELETE` | `/drivers/availability/:id` | Driver | **Delete Shift**: Removes a scheduled shift slot. |
| `GET` | `/drivers/roster` | Admin | **Fleet Roster**: Lists live online/offline driver roster and current shifts. |
| `GET` | `/admin/drivers/:id/calendar` | Admin | **Driver Calendar**: Retrieves full monthly availability calendar for a specific driver. |

### 6.3 Admin Driver & KYC Compliance Inspection

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/admin/drivers/kyc/queue` | Admin | **KYC Review Queue**: Paginated list of drivers with dossiers awaiting administrative review. |
| `GET` | `/admin/drivers/kyc/:id` | Admin | **Driver Dossier**: Complete dossier review screen with all document preview links and selfie checks. |
| `POST` | `/admin/drivers/kyc/:id/approve` | Admin | **Approve KYC**: Marks driver `active`, generates driver digital wallet, and qualifies them for dispatches. |
| `POST` | `/admin/drivers/kyc/:id/reject` | Admin | **Reject KYC**: Sets status to `rejected` with structured feedback notes and rejected field keys. |
| `GET` | `/drivers` | Admin | **List Drivers**: Searchable directory of all drivers with filter by status (`active`, `pending`, `blocked`). |
| `GET` | `/drivers/:id` | Admin | **Driver Profile**: Comprehensive operational driver details. |
| `POST` | `/admin/drivers/:id/block` | Admin | **Block Driver**: Suspends driver account, blocking login and active dispatches. |
| `POST` | `/admin/drivers/:id/unblock` | Admin | **Unblock Driver**: Restores driver to `active` standing. |

---

## 7. Transport Orders Lifecycle

### 7.1 Corporate Partner Orders (B2B Portal)

Mounted under: `/api/v1/company/orders`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `POST` | `/company/orders` | Partner | **Create Order**: Books a transport order with pickup/drop locations, scheduled time, vehicle category, and notes. Generates `order_number` (e.g. `ORD-9K2M4X`). |
| `GET` | `/company/orders` | Partner | **List My Orders**: Returns orders placed by the authenticated enterprise company with pagination and status filter. |
| `GET` | `/company/orders/:orderId` | Partner | **Order Details**: Retrieves specific order, route coordinates, vehicle category, and linked trip status. |
| `PATCH` | `/company/orders/:orderId` | Partner | **Edit Order**: Modifies delivery instructions, contact person, or schedule while still in `received` status. |
| `POST` | `/company/orders/:orderId/cancel` | Partner | **Cancel Order**: Cancels order prior to dispatch, recording cancellation reason and timestamp. |

### 7.2 Admin Dispatch Orders Management

Mounted under: `/api/v1/orders` and `/api/v1/admin/orders`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/orders` | Admin | **Orders Inbox**: Comprehensive list of all incoming orders across all client companies. |
| `GET` | `/orders/:id` | Admin | **Inspect Order**: Detailed view of order, estimated distance, fare calculation, and client details. |
| `GET` | `/orders/:id/trip` | Admin | **Linked Trip**: Retrieves trip generated from an accepted order. |
| `POST` | `/orders/:id/accept` | Admin | **Accept Order & Create Trip**: Confirms or sets `trip_amount`, locks company snapshot, generates `trip_number` (e.g. `TRP-7B3P1Q`), and optionally assigns a driver. |
| `POST` | `/orders/:id/reject` | Admin | **Reject Order**: Rejects order with documented justification, notifying partner and closing ticket. |

---

## 8. Active Trips & Transit Execution

Mounted under: `/api/v1/trips`, `/api/v1/admin/trips`, `/api/v1/driver/trips`, and `/api/v1/company/trips`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/trips` | Admin | **All Dispatches**: Master list of all trips across all statuses (`unassigned`, `assigned`, `ongoing`, `completed`). |
| `GET` | `/driver/trips` | Driver | **Assigned Trips**: Lists dispatches assigned to requesting driver. Gross fare & split rates sanitized. |
| `GET` | `/company/trips` | Partner | **Company Trips**: Lists active and completed trips for the authenticated partner with closing OTP display. |
| `GET` | `/trips/:id` | Authenticated | **Trip Details**: Role-isolated retrieval. Drivers see operational details & payout; partners see client OTP & full fare. |
| `PATCH` | `/trips/:id/assign` | Admin | **Assign / Reassign Driver**: Assigns available driver to unassigned trip or reassigns driver before trip starts. Once the trip has started (`ongoing`), reassignment is prohibited unless explicitly authorized by emergency business rules (`allow_ongoing_reassignment: true` with documented reason). Captures immutable driver snapshot. |
| `PATCH` | `/trips/:id/amount` | Admin | **Edit Trip Amount**: Updates agreed corporate fare and recalculates driver/platform splits before the trip is completed/closed. Once closed (`completed`), the finalized fare is immutable. |
| `POST` | `/trips/:id/selfie` | Driver | **Upload Pre-Trip Selfie**: Driver captures live biometric selfie verification photo before starting trip. |
| `POST` | `/trips/:id/start` | Driver | **Start Trip**: Sets `start_time`, marks status `ongoing`, and verifies pre-trip selfie is present. |
| `POST` | `/trips/:id/close` | Driver | **Complete Trip (OTP Verification)**: Driver enters client's 6-digit closing OTP and closure selfie. Validates code, transitions status to `completed`, and executes atomic wallet credit transaction. |
| `POST` | `/trips/:id/cancel` | Admin | **Cancel Trip**: Cancels active trip and logs audit trail. |
| `GET` | `/trips/:id/report` | Authenticated | **Trip Closure Dossier**: End-of-trip report with start/close selfies, route timeline, itemized expenses, and signatures. |

---

## 9. Operational Trip Expenses

Mounted under: `/api/v1/expenses` and `/api/v1/admin/expenses`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/expenses` | Admin | **All Expenses**: Lists operational expenses across all company trips. |
| `POST` | `/expenses` | Driver, Admin | **Log Expense**: Records toll, parking, fuel, or maintenance cost tied to a trip with mandatory receipt image URL. |
| `GET` | `/expenses/trip/:tripId` | Authenticated | **Trip Expenses**: Itemizes expenses logged during transit for a specific trip. |

---

## 10. Driver Digital Wallet & Transaction Ledger

Mounted under: `/api/v1/wallet`, `/api/v1/admin/wallet`, and `/api/v1/driver/wallet`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/driver/wallet` | Driver | **Driver Balance**: Retrieves authenticated driver's digital wallet balance and currency (INR). |
| `GET` | `/driver/wallet/transactions` | Driver | **Driver Transaction Ledger**: Audit history of all credit and debit entries. Split percentages masked. |
| `GET` | `/wallet/driver/:driverId` | Admin | **Inspect Driver Wallet**: Administrative inspection of any driver's wallet and ledger entries. |
| `POST` | `/admin/wallet/credit` | Admin | **Manual Credit**: Admin manual wallet credit adjustment with audit justification. |
| `POST` | `/admin/wallet/debit` | Admin | **Manual Debit**: Admin manual wallet debit adjustment with audit justification. |

---

## 11. Settlement Payroll & Revenue Split

Mounted under: `/api/v1/payroll` and `/api/v1/admin/payroll`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/payroll` | Admin | **Payroll Records**: Lists settled payroll entries for completed trips. |
| `GET` | `/payroll/trip/:tripId` | Admin | **Trip Payroll Record**: Returns frozen applied rates, driver payout amount, and company share for a trip. |
| `GET` | `/payroll/driver/:driverId` | Admin | **Driver Payroll History**: Cumulative settlement history for an individual driver. |

---

## 12. Corporate Invoicing & Dual-Admin Verification

Mounted under: `/api/v1/invoices`, `/api/v1/admin/invoices`, and `/api/v1/company/statements`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/invoices` | Admin | **All Statements**: Lists monthly corporate statements across all enterprise clients. |
| `GET` | `/company/statements` | Partner | **Client Statements**: Lists verified, published monthly invoices for the authenticated company. |
| `GET` | `/invoices/:id/details` | Admin, Partner | **Statement Breakdown**: Detailed invoice with itemized trip line items, incurred expenses, and net total. |
| `POST` | `/invoices/consolidate` | Admin | **Consolidate Monthly Statement**: Aggregates all closed trips for a company in a calendar month into a `draft` statement. |
| `POST` | `/invoices/generate` | Admin | **Generate Statement**: Creates statement batch for billing period. |
| `POST` | `/invoices/:id/verify` | Admin | **Two-Person Verification Sign-Off**: Admin submits approval. Requires sign-off from two distinct administrators (`verified_by != creator_id`) before status transitions to `verified`/`published`. |

---

## 13. Geolocation, Pincode & Places Proxy

Mounted under: `/api/v1/geo`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/geo/pincode/:pincode` | Public | **PIN Code Resolution**: Resolves 6-digit Indian Postal PIN code via internal Postgres cache, returning district, state, and localities. |
| `GET` | `/geo/places/autocomplete` | Authenticated | **Places Autocomplete Proxy**: Server-side proxy querying Google Places API, securing API keys from frontend exposure. |
| `POST` | `/geo/estimate-route` | Authenticated | **Route & Fare Estimation**: Calculates driving distance (km), estimated duration (mins), and suggested fare between pickup and drop coordinates. |

---

## 14. Executive Reports & Fleet Metrics

Mounted under: `/api/v1/reports` and `/api/v1/admin/reports`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `GET` | `/reports/metrics` | Admin | **KPI Dashboard Metrics**: Master metrics for total orders, active trips, verified drivers, monthly gross revenue, and pending KYC queue. |

---

## 15. Dynamic OTP Engine

Mounted under: `/api/v1/otps`

| Method | Endpoint | Access | Summary & Description |
|---|---|---|---|
| `POST` | `/otps/generate` | Internal / Admin | **Generate OTP**: Creates 6-digit verification code with 10-minute expiry and purpose tracking (`trip_close`, `phone_verification`). |
| `POST` | `/otps/verify` | Authenticated | **Verify OTP**: Checks entered OTP against database record, incrementing attempts and enforcing 3-attempt lockout. |

---

## 🔗 Related Documentation

- 📖 **[Root Documentation](../README.md)**: Architectural overview, setup instructions, and demo credentials.
- 📖 **[Database Documentation](database.md)**: Complete 25-table relational schema and migration history.
- 📖 **[Architecture Document](architecture.md)**: Modular Monolith design, layer boundaries, and message constants.
- 📖 **[Security Guidelines](security.md)**: Argon2 hashing, RBAC guards, and financial confidentiality standards.
