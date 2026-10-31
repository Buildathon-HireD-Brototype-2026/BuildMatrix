# 🚚 HireD TMS — Comprehensive RESTful API Documentation & Endpoint Specification

The **HireD Backend API** is an enterprise-grade Modular Monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL**.

- **Base URL (Local)**: `http://localhost:5000/api/v1`
- **Interactive Swagger Documentation**: `http://localhost:5000/api/docs`
- **Authentication Scheme**: Bearer JSON Web Tokens (`Authorization: Bearer <access_token>`)
- **Standard Protocol**: HTTPS / HTTP 1.1 JSON with uniform response envelopes
- **Supported Roles**: `admin`, `partner`, `driver` *(Single-tier administrative hierarchy; no intermediate `manager` role)*

---

## 📑 Table of Contents

- [1. Standard API Conventions & Envelopes](#1-standard-api-conventions--envelopes)
- [2. System Health & Diagnostics](#2-system-health--diagnostics)
- [3. Platform Settings & SMS Gateway Controls](#3-platform-settings--sms-gateway-controls)
- [4. Authentication & Identity Management](#4-authentication--identity-management)
  - [4.1 Platform Administrator Authentication](#41-platform-administrator-authentication)
  - [4.2 B2B Enterprise Partner Authentication](#42-b2b-enterprise-partner-authentication)
  - [4.3 Commercial Driver Authentication & Registration](#43-commercial-driver-authentication--registration)
  - [4.4 Unified Token Refresh](#44-unified-token-refresh)
- [5. User Account Management](#5-user-account-management)
- [6. Companies & Enterprise B2B Accounts](#6-companies--enterprise-b2b-accounts)
- [7. Commercial Drivers & KYC Compliance](#7-commercial-drivers--kyc-compliance)
  - [7.1 Driver Self-Service KYC Dossier (Steps 1–5)](#71-driver-self-service-kyc-dossier-steps-15)
  - [7.2 Driver Availability & Shift Scheduling](#72-driver-availability--shift-scheduling)
  - [7.3 Admin Driver & KYC Compliance Inspection](#73-admin-driver--kyc-compliance-inspection)
- [8. Transport Orders Lifecycle](#8-transport-orders-lifecycle)
  - [8.1 Corporate Partner Orders (B2B Portal)](#81-corporate-partner-orders-b2b-portal)
  - [8.2 Admin Dispatch Orders Management](#82-admin-dispatch-orders-management)
- [9. Active Trips & Transit Execution](#9-active-trips--transit-execution)
  - [9.1 Corporate Partner Trips](#91-corporate-partner-trips)
  - [9.2 Dispatcher & Driver Transit Execution](#92-dispatcher--driver-transit-execution)
- [10. Operational Trip Expenses & 1-Click Reimbursement](#10-operational-trip-expenses--1-click-reimbursement)
- [11. Driver Digital Wallet & Ledger Adjustments](#11-driver-digital-wallet--ledger-adjustments)
- [12. Settlement Payroll & Revenue Split](#12-settlement-payroll--revenue-split)
- [13. Corporate Invoicing, Tax Invoices & Dual-Admin Verification](#13-corporate-invoicing-tax-invoices--dual-admin-verification)
  - [13.1 Partner Invoices & Proof Submission](#131-partner-invoices--proof-submission)
  - [13.2 Partner Periodic Statements](#132-partner-periodic-statements)
  - [13.3 Admin Invoicing & Dual-Admin Verification](#133-admin-invoicing--dual-admin-verification)
- [14. Geolocation, Pincode & Places Proxy](#14-geolocation-pincode--places-proxy)
- [15. Executive Reports & PRD 5.5 Fleet Analytics](#15-executive-reports--prd-55-fleet-analytics)
- [16. Immutable Audit Trail & System Activity Logs](#16-immutable-audit-trail--system-activity-logs)
- [17. Dynamic OTP Engine](#17-dynamic-otp-engine)
- [18. Related Documentation & Verification Scorecard](#18-related-documentation--verification-scorecard)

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
  "statusCode": 400,
  "message": "Validation error or business rule violation",
  "error": "BAD_REQUEST",
  "details": [
    "pickup_location: Pickup address is required"
  ],
  "timestamp": "2026-10-31T07:15:00.000Z",
  "path": "/api/v1/orders"
}
```

### Common HTTP Status Codes & Error Codes
| Status Code | Error Code | Description |
|---|---|---|
| `200 OK` | — | Request succeeded; response payload in `data`. |
| `201 Created` | — | Resource created; URI reference in `data`. |
| `400 Bad Request` | `VALIDATION_ERROR`, `BAD_REQUEST` | Invalid payload, schema mismatch, or business assertion failure. |
| `401 Unauthorized` | `UNAUTHORIZED`, `TOKEN_EXPIRED` | Missing, invalid, or expired JWT bearer token. |
| `403 Forbidden` | `FORBIDDEN`, `ACCESS_DENIED` | Role insufficient (e.g. non-admin attempting wallet adjustment). |
| `404 Not Found` | `NOT_FOUND` | Requested entity (order, trip, driver, company) does not exist. |
| `409 Conflict` | `CONFLICT`, `RESOURCE_EXISTS` | State conflict (e.g. accepting order not in `received` status). |
| `429 Too Many Requests` | `RATE_LIMIT_EXCEEDED` | Throttler limit exceeded (>100 requests per 60 seconds). |
| `500 Internal Error` | `INTERNAL_SERVER_ERROR` | Unhandled exception logged with unique correlation ID. |

---

## 2. System Health & Diagnostics

Mounted under: `/api/v1/health`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Master platform health check; confirms server uptime, timestamp, and environment. |

#### `GET /health`
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "HireD API is running",
  "data": {
    "status": "ok",
    "uptime": 3387.12,
    "timestamp": "2026-10-31T07:18:18.666Z",
    "environment": "development"
  }
}
```

---

## 3. Platform Settings & SMS Gateway Controls

Mounted under: `/api/v1/admin/settings`, `/api/v1/driver/auth-settings`, `/api/v1/company/auth-settings`, `/api/v1/public/auth-settings`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/driver/auth-settings` | Public | Returns driver OTP verification mode and demo code status. |
| `GET` | `/company/auth-settings` | Public | Returns company OTP verification mode. |
| `GET` | `/public/auth-settings` | Public | Returns platform auth mode flags (strict vs bypass). |
| `GET` | `/admin/settings` | Admin | Retrieves all platform configuration flags and SMS settings. |
| `PATCH` | `/admin/settings/driver-auth` | Admin | Updates driver OTP bypass toggle and demo OTP code. |
| `PATCH` | `/admin/settings/company-auth` | Admin | Updates company OTP bypass toggle and demo OTP code. |
| `GET` | `/admin/settings/sms-gateway` | Admin | Retrieves active SMS provider configuration (Fast2SMS / Twilio). |
| `PATCH` | `/admin/settings/sms-gateway` | Admin | Updates SMS gateway provider and credentials. |
| `POST` | `/admin/settings/sms-gateway/test` | Admin | Dispatches a live test SMS message to verify gateway connectivity. |

### Payloads

#### `PATCH /admin/settings/driver-auth` & `/company-auth`
- **Request Body:**
```json
{
  "otpVerificationEnabled": true,
  "demoOtp": "123456"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Driver authentication settings updated successfully",
  "data": {
    "driver_signup_otp_verification_enabled": true,
    "driver_signup_demo_otp": "123456",
    "otpVerificationEnabled": true,
    "demoOtp": "123456"
  }
}
```

#### `PATCH /admin/settings/sms-gateway`
- **Request Body:**
```json
{
  "provider": "fast2sms",
  "fast2smsApiKey": "live_f2s_key_abc123xyz789",
  "forceLiveSms": true,
  "twilioAccountSid": "AC_optional",
  "twilioAuthToken": "auth_optional",
  "twilioPhoneNumber": "+1234567890"
}
```

#### `POST /admin/settings/sms-gateway/test`
- **Request Body:**
```json
{
  "phone": "9876543210"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Test SMS dispatched successfully via FAST2SMS",
  "data": {
    "success": true,
    "provider": "fast2sms",
    "messageId": "f2s_req_8941028"
  }
}
```

---

## 4. Authentication & Identity Management

### 4.1 Platform Administrator Authentication
Mounted under: `/api/v1/admin`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/admin/login` | Public | Authenticates admin using email and password. Sets HTTP-only refresh cookie. |
| `POST` | `/admin/refresh` | Public | Rotates refresh token and generates fresh access token. |
| `POST` | `/admin/logout` | Admin | Revokes refresh token and ends session. |
| `GET` | `/admin/profile` | Admin | Retrieves administrator identity details. |

#### `POST /admin/login`
- **Request Body**:
```json
{
  "email": "admin@hired.com",
  "password": "SuperAdminSecurePassword2026!"
}
```
- **Response (`200 OK`)**:
> **Headers**: `Set-Cookie: admin_refreshToken=eyJhbGci...; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`
```json
{
  "success": true,
  "message": "Admin authenticated successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "email": "admin@hired.com",
      "name": "Platform Administrator",
      "role": "admin"
    }
  }
}
```

---

### 4.2 B2B Enterprise Partner Authentication
Mounted under: `/api/v1/company`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/company/login` | Public | Authenticates enterprise client via email and password. |
| `POST` | `/company/forgot-password` | Public | Dispatches 6-digit password reset verification OTP to partner email. |
| `POST` | `/company/reset-password` | Public | Validates 6-digit OTP code and updates partner account password. |
| `POST` | `/company/refresh` | Public | Rotates partner access token. |
| `POST` | `/company/logout` | Partner | Revokes active partner refresh token. |
| `GET` | `/company/profile` | Partner | Returns company profile, address, contact details, and revenue split. |
| `PATCH` | `/company/profile` | Partner | Updates non-compliance company details (contact person, phone, address). |
| `GET` | `/company/dashboard` | Partner | Master B2B telemetry: total orders, active trips, and expenditure summary. |
| `GET` | `/company/documents` | Partner | Lists compliance documents uploaded by partner company. |
| `POST` | `/company/documents` | Partner | Uploads compliance document file (`multipart/form-data`). |
| `DELETE` | `/company/documents/:documentId` | Partner | Deletes compliance document. |
| `GET` | `/company/documents/:documentId/download` | Partner | Streams uploaded compliance document file. |
| `POST` | `/company/submit-review` | Partner | Submits company dossier for admin review; transitions to `under_review`. |

#### `POST /company/login`
- **Request Body**:
```json
{
  "email": "ops@apexcargo.com",
  "password": "SecurePartnerPass123!"
}
```
- **Response (`200 OK`)**:
> **Headers**: `Set-Cookie: company_refreshToken=eyJhbGci...; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 5,
      "email": "ops@apexcargo.com",
      "name": "Apex Partner Account",
      "role": "partner",
      "company_id": 1
    }
  }
}
```

#### `POST /company/forgot-password`
```json
{
  "email": "ops@apexcargo.com"
}
```

#### `POST /company/reset-password`
```json
{
  "email": "ops@apexcargo.com",
  "otp": "849201",
  "newPassword": "BrandNewSecurePassword123!",
  "confirmPassword": "BrandNewSecurePassword123!"
}
```

---

### 4.3 Commercial Driver Authentication & Registration
Mounted under: `/api/v1/driver`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/driver/check-phone` | Public | Checks whether a mobile number is already registered. |
| `POST` | `/driver/send-otp` | Public | Dispatches SMS verification OTP to driver's phone. |
| `POST` | `/driver/verify-otp` | Public | Verifies 6-digit SMS OTP against mobile number. |
| `POST` | `/driver/register` | Public | Onboards new driver record after phone verification. |
| `POST` | `/driver/login` | Public | Authenticates commercial driver using phone and password. |
| `POST` | `/driver/refresh` | Public | Rotates driver bearer session token. |
| `POST` | `/driver/logout` | Driver | Ends driver mobile session. |
| `GET` | `/driver/profile` | Driver | Returns driver profile, active KYC state, and verification status. |
| `PATCH` | `/driver/profile` | Driver | Updates editable profile fields. |
| `POST` | `/driver/forgot-password` | Public | Sends password reset OTP to driver phone. |
| `POST` | `/driver/reset-password` | Public | Validates OTP and updates driver password. |

#### `POST /driver/send-otp`
```json
{
  "phone": "9876543210"
}
```

#### `POST /driver/verify-otp`
```json
{
  "phone": "9876543210",
  "otp": "123456"
}
```

#### `POST /driver/register`
```json
{
  "phone": "9876543210",
  "name": "Kavitha Raj",
  "password": "DriverSecretPassword123!",
  "pincode": "682025"
}
```

#### `POST /driver/login`
- **Request Body**:
```json
{
  "phone": "9876543210",
  "password": "DriverSecretPassword123!"
}
```
- **Response (`200 OK`)**:
> **Headers**: `Set-Cookie: driver_refreshToken=eyJhbGci...; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 10,
      "phone": "+91 9876543210",
      "name": "Verified Driver 1",
      "role": "driver"
    }
  }
}
```

#### `POST /driver/reset-password`
```json
{
  "phone": "9876543210",
  "otp": "123456",
  "newPassword": "NewDriverPassword456!"
}
```

---

### 4.4 Unified Token Refresh
Mounted under: `/api/v1/admin/refresh`, `/api/v1/company/refresh`, `/api/v1/driver/refresh`

* **Web Browsers (Admin & Company/B2B Portals)**: The browser sends the request with credentials/cookies (`admin_refreshToken`, `company_refreshToken`) and empty body `{}`. The backend rotates the `HttpOnly` cookie and returns `{ accessToken, user }`. To prevent XSS token theft, the refresh token is strictly prohibited from leaking into the JSON body on web portals.
* **Mobile Apps (Driver App)**: Supplies the token directly in the JSON body from encrypted hardware storage (`expo-secure-store`) and receives the rotated tokens in the response body.

- **Request Body (Optional for Web Clients)**:
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

- **Response (`200 OK`)**:
> **Headers**: Rotates the corresponding `HttpOnly` refresh cookie.
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
*(Note: `refreshToken` is omitted from the JSON response for web portals to preserve cookie security; it is returned for mobile apps).*

---

## 5. User Account Management

Mounted under: `/api/v1/users` and `/api/v1/admin/users`  
*Enforces strict role-based access control (`@Roles('admin')`)*.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/users` | Admin | Returns list of all user identities across platform. |
| `GET` | `/users/:id` | Admin | Retrieves specific user profile by numeric ID. |
| `PATCH` | `/users/:id/status` | Admin | Updates account status (`active`, `inactive`, `suspended`). |
| `PATCH` | `/users/:id/company` | Admin | Links or reassigns user account to a company. |

### Payloads

#### `PATCH /users/:id/status`
- **Request Body:**
```json
{
  "status": "suspended"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "User status updated successfully",
  "data": {
    "id": 14,
    "email": "driver.vikram@gmail.com",
    "role": "driver",
    "status": "suspended",
    "updated_at": "2026-10-31T07:18:22Z"
  }
}
```

#### `PATCH /users/:id/company`
- **Request Body:**
```json
{
  "company_id": 5
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "User company updated successfully",
  "data": {
    "id": 8,
    "email": "ops.lead@apexcargo.com",
    "company_id": 5
  }
}
```

---

## 6. Companies & Enterprise B2B Accounts

Mounted under: `/api/v1/companies` and `/api/v1/admin/companies`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/companies` | Admin | Lists enterprise clients with optional `status` and `search` filters. |
| `GET` | `/companies/:id` | Admin, Partner | Retrieves company dossier, KYC verification state, and revenue splits. |
| `POST` | `/companies` | Admin | Onboards a new company with revenue share percentages. |
| `PATCH` | `/companies/:id` | Admin | Updates company details (address, contact, status). |
| `DELETE` | `/companies/:id` | Admin | Deletes an unverified company profile. |
| `PATCH` | `/companies/:id/split` | Admin | Updates driver vs platform revenue share split percentages (must total 100%). |
| `GET` | `/companies/:id/documents` | Admin, Partner | Lists company compliance documents (GSTIN, PAN, incorporation). |
| `POST` | `/companies/:id/documents` | Admin, Partner | Uploads compliance document (`multipart/form-data`). |
| `PATCH` | `/companies/:id/documents/:documentId/status` | Admin | Approves or rejects compliance document with mandatory notes. |
| `GET` | `/companies/:id/documents/:documentId/download` | Admin, Partner | Streams uploaded company compliance document. |
| `DELETE` | `/companies/:id/documents/:documentId` | Admin, Partner | Deletes compliance document file. |
| `POST` | `/companies/:id/submit-review` | Admin, Partner | Transitions status from `onboarding` to `under_review`. |
| `POST` | `/companies/:id/verify` | Admin | Verifies company; unlocks transport ordering. |
| `POST` | `/companies/:id/block` | Admin | Blocks company account and terminates active sessions. |
| `POST` | `/companies/:id/allow` | Admin | Unblocks and activates company account. |

### Payloads

#### `POST /companies`
- **Request Body:**
```json
{
  "name": "LogiCorp India Pvt Ltd",
  "contact_name": "Ramesh Kumar",
  "email": "admin@logicorp.in",
  "password": "SecurePartner123!",
  "phone": "9876543210",
  "address": "Infopark Phase 2, Kochi - 682042",
  "status": "onboarding",
  "driver_share_percent": 30,
  "platform_share_percent": 70
}
```

#### `PATCH /companies/:id/split`
- **Request Body:**
```json
{
  "driver_share_percent": 35,
  "platform_share_percent": 65
}
```

#### `PATCH /companies/:id/documents/:documentId/status`
- **Request Body:**
```json
{
  "status": "verified",
  "notes": "GST certificate verified against government GSTIN portal."
}
```

---

## 7. Commercial Drivers & KYC Compliance

Mounted under: `/api/v1/drivers` and `/api/v1/admin/drivers`

### 7.1 Driver Self-Service KYC Dossier (Steps 1–5)
Drivers complete a mandatory 5-step verification process before taking dispatches:

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/drivers/kyc/state` | Driver | Returns current onboarding step (1–5) and verification state. |
| `GET` | `/drivers/kyc/view` | Driver, Public | Retrieves driver's saved KYC dossier. |
| `POST` | `/drivers/kyc/upload-url` | Driver | Generates short-lived presigned Cloudflare R2 upload URL. |
| `PUT` | `/drivers/kyc/local-upload` | Public | Fallback multipart file upload stream. |
| `POST` | `/drivers/kyc/step/personal` | Driver | **Step 1**: Submits DOB, gender, address, and PIN code. |
| `POST` | `/drivers/kyc/step/selfie` | Driver | **Step 1b**: Saves biometric face selfie photo URL. |
| `POST` | `/drivers/kyc/step/document/:type` | Driver | **Steps 2, 3, 4**: Submits DL, Aadhaar, or PAN document metadata & URLs. |
| `POST` | `/drivers/kyc/step/nominee` | Driver | **Step 5**: Registers emergency nominee name, relation, and phone. |
| `POST` | `/drivers/kyc/submit` | Driver | Finalizes dossier and transitions status to `under_review`. |
| `GET` | `/drivers/kyc/pincode/:pincode` | Driver | Resolves Indian postal PIN code to city, district, and state. |
| `POST` | `/drivers/push-token` | Driver | Registers mobile Expo Push Notification token. |

#### Step 1: Personal Details (`POST /drivers/kyc/step/personal`)
```json
{
  "date_of_birth": "1994-06-15",
  "gender": "male",
  "address_line1": "Flat 4B, Emerald Heights",
  "address_line2": "Palarivattom",
  "city": "Kochi",
  "district": "Ernakulam",
  "state": "Kerala",
  "pincode": "682025"
}
```

#### Step 1b: Face Selfie (`POST /drivers/kyc/step/selfie`)
```json
{
  "selfie_url": "https://storage.hired.com/kyc/selfie_driver_42.jpg"
}
```

#### Steps 2–4: Documents (`POST /drivers/kyc/step/document/:type`)
- Valid types in path: `driving_license`, `aadhaar`, `pan`
```json
{
  "document_number": "KL0720190012345",
  "expiry_date": "2032-12-31",
  "front_url": "https://storage.hired.com/kyc/dl_front_42.jpg",
  "back_url": "https://storage.hired.com/kyc/dl_back_42.jpg"
}
```

#### Step 5: Nominee Details (`POST /drivers/kyc/step/nominee`)
```json
{
  "nominee_name": "Sujatha Nair",
  "nominee_relation": "Spouse",
  "nominee_phone": "9876543211"
}
```

---

### 7.2 Driver Availability & Shift Scheduling
Mounted under: `/api/v1/drivers/availability`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/drivers/availability` | Driver, Admin | Retrieves driver's recurring weekly availability slots. |
| `POST` | `/drivers/availability` | Driver | Adds an availability time block. |
| `PUT` | `/drivers/availability/:id` | Driver | Modifies start time, end time, or active state of slot. |
| `DELETE` | `/drivers/availability/:id` | Driver | Removes availability slot. |

#### `POST /drivers/availability`
```json
{
  "day_of_week": 1,
  "start_time": "08:00:00",
  "end_time": "18:00:00",
  "is_available": true
}
```

---

### 7.3 Admin Driver & KYC Compliance Inspection
Mounted under: `/api/v1/admin/drivers` and `/api/v1/drivers`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/drivers` | Admin | Returns list of all drivers with optional `pickup_pincode`, `status`, and `search` filters. |
| `GET` | `/drivers/roster` | Admin | Returns current active driver shift roster and location telemetry. |
| `GET` | `/drivers/:id` | Admin | Retrieves complete driver profile dossier by numeric ID. |
| `POST` | `/drivers` | Admin | Manually creates driver profile. |
| `GET` | `/drivers/:id/calendar` | Admin | Returns driver availability calendar for dispatch planning. |
| `GET` | `/drivers/kyc/queue` | Admin | Lists pending driver KYC dossiers awaiting compliance decision. |
| `GET` | `/drivers/kyc/:id` | Admin | Inspects driver KYC submission, document images, and nominee. |
| `POST` | `/drivers/kyc/:id/approve` | Admin | Approves KYC dossier; unlocks active driver transit status. |
| `POST` | `/drivers/kyc/:id/reject` | Admin | Rejects KYC submission with mandatory audit justification reason. |
| `POST` | `/drivers/:id/block` | Admin | Blocks driver account and halts trip assignments. |
| `POST` | `/drivers/:id/allow` | Admin | Unblocks driver account. |
| `GET` | `/drivers/:id/documents` | Admin, Driver | Lists driver compliance documents. |
| `POST` | `/drivers/:id/documents/upload` | Admin, Driver | Uploads driver document file. |
| `GET` | `/drivers/:id/documents/:documentId/download` | Admin, Driver | Downloads driver document file. |

#### `POST /drivers/kyc/:id/reject`
- **Request Body:**
```json
{
  "rejection_reason": "Driving license front image is illegible. Please re-upload high-resolution photo."
}
```

---

## 8. Transport Orders Lifecycle

Mounted under: `/api/v1/company/orders` (Partner) and `/api/v1/orders` / `/api/v1/admin/orders` (Admin)

### 8.1 Corporate Partner Orders (B2B Portal)
Mounted under: `/api/v1/company/orders`  
*Role required: `partner`. Company ID is always derived from authenticated JWT.*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/company/orders` | Partner | Creates transport order. Requires verified company status. |
| `GET` | `/company/orders` | Partner | Paginated order history with `status`, `from_date`, `to_date` filters. |
| `GET` | `/company/orders/:orderId` | Partner | Fetches order details. |
| `PATCH` | `/company/orders/:orderId` | Partner | Edits order while in `received` status (locked once accepted). |
| `POST` | `/company/orders/:orderId/cancel` | Partner | Cancels pending order with mandatory reason. |

#### `POST /company/orders`
- **Request Body**:
```json
{
  "pickup_location": "Kochi Airport Terminal 2, Nedumbassery, Kerala - 683572",
  "drop_location": "Infopark Phase 1, Kakkanad, Kochi - 682042",
  "scheduled_at": "2026-11-05T09:30:00Z",
  "vehicle_type": "sedan",
  "passenger_count": 2,
  "contact_person": "Arjun Menon",
  "contact_phone": "9876543210",
  "notes": "Flight AI-512 passenger arrival. Hold name sign at Gate 4.",
  "estimated_distance_km": 28.5,
  "estimated_duration_minutes": 55
}
```
- **Response (`201 Created`)**:
```json
{
  "success": true,
  "message": "Order created successfully",
  "data": {
    "id": 108,
    "order_code": "ORD-7K2M9X",
    "company_id": 5,
    "status": "received",
    "pickup_location": "Kochi Airport Terminal 2, Nedumbassery, Kerala - 683572",
    "drop_location": "Infopark Phase 1, Kakkanad, Kochi - 682042",
    "scheduled_at": "2026-11-05T09:30:00.000Z",
    "passenger_count": 2,
    "created_at": "2026-10-31T07:20:00.000Z"
  }
}
```

#### `POST /company/orders/:orderId/cancel`
```json
{
  "cancellation_reason": "Executive canceled meeting in Kochi."
}
```

---

### 8.2 Admin Dispatch Orders Management
Mounted under: `/api/v1/orders` and `/api/v1/admin/orders`  
*Role required: `admin`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/orders` | Admin | Returns list of all platform orders with `status`, `source`, and `search` filters. |
| `GET` | `/orders/:id` | Admin | Retrieves specific order details by ID. |
| `GET` | `/orders/:id/trip` | Admin | Returns linked trip with assigned driver details (or null if unaccepted). |
| `POST` | `/orders` | Admin | Dispatcher creates order on behalf of verified company. |
| `POST` | `/orders/:id/accept` | Admin | Accepts order and auto-creates active Trip record. Optionally assigns driver. |
| `POST` | `/orders/:id/reject` | Admin | Rejects order with structured reason code and remarks. |

#### Manual Order Creation (`POST /orders`)
```json
{
  "company_id": 5,
  "pickup_location": "Kochi Airport, Kerala",
  "drop_location": "Infopark Kochi, Kerala",
  "scheduled_at": "2026-11-05T10:00:00Z",
  "vehicle_type": "sedan",
  "passenger_count": 1,
  "estimated_amount": 850.00,
  "estimated_duration_minutes": 45,
  "estimated_distance_km": 22.5,
  "contact_person": "Rahul Sharma",
  "contact_phone": "9876543210",
  "notes": "Handle with care",
  "source": "admin"
}
```

#### `POST /orders/:id/accept`
```json
{
  "driver_id": 14,
  "trip_amount": 850.00,
  "notes": "Assigned to top-rated airport shuttle driver",
  "estimated_duration_minutes": 50
}
```

#### `POST /orders/:id/reject`
```json
{
  "rejection_reason": "No vehicles available matching requested SUV specification in North Zone",
  "rejected_by": 1
}
```

---

## 9. Active Trips & Transit Execution

Mounted under: `/api/v1/trips`, `/api/v1/admin/trips`, `/api/v1/driver/trips`, and `/api/v1/company/trips`

### 9.1 Corporate Partner Trips
Mounted under: `/api/v1/company/trips`  
*Role required: `partner`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/company/trips` | Partner | Retrieves company's transit trips. |
| `GET` | `/company/trips/:id` | Partner | Retrieves single trip telemetry and status. |
| `GET` | `/company/trips/:id/report` | Partner | Generates consolidated transit report for the trip. |

---

### 9.2 Dispatcher & Driver Transit Execution
Mounted under: `/api/v1/trips` (and aliases `/admin/trips`, `/driver/trips`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/trips` | Admin, Driver | Lists trips matching active user scope. |
| `GET` | `/trips/:id` | Admin, Driver | Returns trip details and waypoint timestamps. |
| `GET` | `/trips/:id/report` | Admin, Driver | Detailed transit execution report. |
| `POST` | `/trips` | Admin | Creates a manual trip record linked to an order. |
| `PATCH` | `/trips/:id/assign` | Admin | Assigns or reassigns driver to an active trip. |
| `PATCH` | `/trips/:id/amount` | Admin | Adjusts agreed trip billing amount before closure. |
| `PATCH` | `/trips/:id/eta` | Admin | Overrides transit ETA or duration estimate. |
| `PATCH` | `/trips/:id` | Admin | Updates destination, passenger count, or remarks. |
| `POST` | `/trips/:id/start` | Admin, Driver | Begins trip; captures start odometer or biometric selfie. |
| `POST` | `/trips/:id/selfie` | Admin, Driver | Uploads driver verification selfie during transit. |
| `POST` | `/trips/:id/close` | Admin, Driver | Completes trip using passenger OTP. Triggers automated payroll splits. |
| `POST` | `/trips/:id/expenses` | Admin, Driver | Logs toll, fuel, or parking operational expense. |
| `PATCH` | `/trips/:id/cancel` | Admin | Dispatcher cancels active trip with justification. |

### Payloads

#### `PATCH /trips/:id/assign`
```json
{
  "driver_id": 14,
  "notes": "Emergency reassignment due to mechanical failure",
  "allow_ongoing_reassignment": true,
  "reassignment_reason": "Vehicle breakdown on previous assignment"
}
```

#### `PATCH /trips/:id/amount`
```json
{
  "trip_amount": 950.00,
  "notes": "Additional waiting fee added per corporate agreement"
}
```

#### `PATCH /trips/:id/eta`
```json
{
  "eta": "2026-11-05T11:15:00Z",
  "estimated_duration_minutes": 65,
  "notes": "Severe monsoon waterlogging on bypass route"
}
```

#### `POST /trips/:id/close`
```json
{
  "otp": "649102",
  "closure_selfie_url": "https://storage.hired.com/trips/selfie_close_201.jpg",
  "expenses_confirmed": true
}
```

---

## 10. Operational Trip Expenses & 1-Click Reimbursement

Mounted under: `/api/v1/expenses` (aliases `/admin/expenses`, `/driver/expenses`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/expenses` | Admin, Driver | Lists trip expenses. Drivers see only their logged expenses; admins see all. |
| `GET` | `/expenses/trip/:tripId` | Admin, Driver | Retrieves all expense receipts logged against a trip. |
| `GET` | `/expenses/:id` | Admin, Driver | Retrieves single expense receipt details. |
| `POST` | `/expenses` | Admin, Driver | Submits operational expense (`toll`, `parking`, `fuel`, `other`). |
| `POST` | `/expenses/:id/reimburse` | Admin | **1-Click Reimbursement**: Approves expense and credits driver wallet instantly. |

### Payloads

#### `POST /expenses`
- **Request Body:**
```json
{
  "trip_id": 201,
  "expense_type": "toll",
  "amount": 160.00,
  "description": "National Highway FASTag Electronic Toll Plaza",
  "receipt_url": "https://storage.hired.com/receipts/toll_plaza_201.jpg"
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Expense logged successfully",
  "data": {
    "id": 55,
    "trip_id": 201,
    "expense_type": "toll",
    "amount": 160.00,
    "status": "pending",
    "created_at": "2026-10-31T07:22:00Z"
  }
}
```

#### `POST /expenses/:id/reimburse`
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Expense reimbursed and credited to driver wallet successfully",
  "data": {
    "expense_id": 55,
    "status": "reimbursed",
    "wallet_transaction_id": 904,
    "driver_id": 14,
    "credited_amount": 160.00,
    "new_balance": 4120.50
  }
}
```

---

## 11. Driver Digital Wallet & Ledger Adjustments

Mounted under: `/api/v1/wallet` and `/api/v1/admin/wallet`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/wallet` | Driver, Admin | Retrieves current authenticated driver's wallet balance and ledger status. |
| `GET` | `/wallet/transactions` | Driver, Admin | Paginated statement of driver credits, debits, and trip earnings. |
| `GET` | `/wallet/drivers` | Admin | Master fleet ledger view of all driver wallet balances. |
| `GET` | `/wallet/:driverId/wallet` | Admin | Fetches single driver wallet balance by driver ID. |
| `GET` | `/wallet/:driverId/wallet/transactions` | Admin | Fetches transaction audit history for a driver wallet. |
| `GET` | `/wallet/driver/:driverId` | Admin | Direct alias for driver wallet inspection. |
| `GET` | `/wallet/driver/:driverId/transactions` | Admin | Direct alias for driver wallet transactions. |
| `POST` | `/wallet/credit` | Admin | Issues manual audit credit with mandatory category and justification. |
| `POST` | `/wallet/debit` | Admin | Issues manual penalty or deduction debit with mandatory justification. |
| `POST` | `/wallet/adjust` | Admin | Governed adjustment endpoint supporting both credit and debit. |

### Payloads

#### `POST /wallet/adjust`
- **Request Body:**
```json
{
  "driver_id": 14,
  "type": "credit",
  "amount": 500.00,
  "category": "incentive_bonus",
  "reason": "Top performer Diwali incentive for zero-cancellation week",
  "reference_id": "BONUS-DIWALI-2026",
  "trip_id": 201
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Driver wallet adjusted successfully",
  "data": {
    "transaction_id": 905,
    "driver_id": 14,
    "type": "credit",
    "amount": 500.00,
    "category": "incentive_bonus",
    "previous_balance": 4120.50,
    "current_balance": 4620.50,
    "timestamp": "2026-10-31T07:25:00Z"
  }
}
```

#### `POST /wallet/credit`
```json
{
  "driver_id": 14,
  "amount": 250.00,
  "category": "fuel_compensation",
  "reason": "Detour compensation approved by admin dispatcher",
  "reference_id": "FUEL-DETOUR-771"
}
```

#### `POST /wallet/debit`
```json
{
  "driver_id": 14,
  "amount": 100.00,
  "category": "speeding_fine",
  "reason": "Speed governor telemetry violation (>90 km/h on bypass)",
  "reference_id": "FINE-SPD-009"
}
```

---

## 12. Settlement Payroll & Revenue Split

Mounted under: `/api/v1/payroll` and `/api/v1/admin/payroll`  
*Role required: `admin`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/payroll` | Admin | Lists historical payroll disbursement runs across the fleet. |
| `GET` | `/payroll/trip/:tripId` | Admin | Computes driver earnings vs company platform split for a trip. |
| `GET` | `/payroll/driver/:driverId` | Admin | Computes aggregate unbilled/billed payroll for a specific driver. |
| `GET` | `/payroll/:id` | Admin | Retrieves specific finalized payroll settlement record. |

#### Sample Response (`GET /payroll/trip/201`)
```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": {
    "trip_id": 201,
    "order_id": 108,
    "company_id": 5,
    "driver_id": 14,
    "trip_amount": 850.00,
    "split_terms": {
      "driver_share_percent": 30.0,
      "platform_share_percent": 70.0
    },
    "calculations": {
      "driver_gross_earning": 255.00,
      "platform_revenue": 595.00,
      "reimbursed_expenses": 160.00,
      "total_driver_payout": 415.00
    },
    "settlement_status": "calculated"
  }
}
```

---

## 13. Corporate Invoicing, Tax Invoices & Dual-Admin Verification

Mounted under: `/api/v1/company/invoices`, `/api/v1/company/statements`, and `/api/v1/invoices`

### 13.1 Partner Invoices & Proof Submission
Mounted under: `/api/v1/company/invoices`  
*Role required: `partner`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/company/invoices` | Partner | Lists issued corporate invoices for the authenticated company. |
| `GET` | `/company/invoices/:invoiceId` | Partner | Retrieves invoice line items and outstanding balance. |
| `POST` | `/company/invoices/:invoiceId/payment` | Partner | Uploads bank transfer UTR proof (`multipart/form-data`). |
| `GET` | `/company/invoices/:invoiceId/receipt` | Partner | Downloads payment receipt or remittance voucher. |

#### `POST /company/invoices/:invoiceId/payment` (`multipart/form-data`)
- **Form Fields:**
  - `utr_number`: `"HDFCN26301984210"`
  - `payment_date`: `"2026-10-31"`
  - `bank_name`: `"HDFC Bank"`
  - `paid_amount`: `45000.00`
  - `payment_method`: `"NEFT"`
  - `payment_notes`: `"Payment for October 2026 Airport Transfers"`
  - `receipt`: *(Binary file upload)*

---

### 13.2 Partner Periodic Statements
Mounted under: `/api/v1/company/statements`  
*Role required: `partner`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/company/statements` | Partner | Lists published monthly billing statements. |
| `GET` | `/company/statements/:statementId` | Partner | Retrieves summary of statement (credits, debits, balance). |
| `GET` | `/company/statements/:statementId/trips` | Partner | Lists all completed transit trips itemized in the statement. |

---

### 13.3 Admin Invoicing & Dual-Admin Verification
Mounted under: `/api/v1/invoices` and `/api/v1/admin/invoices`  
*Role required: `admin`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/invoices` | Admin | Retrieves all billing statements across all corporate accounts. |
| `GET` | `/invoices/company` | Partner | Scoped access for partner to view company statements. |
| `GET` | `/invoices/company/:companyId` | Admin | Inspects statements for a specific company ID. |
| `GET` | `/invoices/tax-invoices` | Admin | Lists formal GST tax invoices with status filter. |
| `GET` | `/invoices/tax-invoices/:invoiceId` | Admin | Retrieves GST Tax Invoice with line items and tax breakdown. |
| `GET` | `/invoices/tax-invoices/:invoiceId/receipt` | Admin | Downloads payment confirmation voucher. |
| `POST` | `/invoices/tax-invoices/:invoiceId/verify-payment` | Admin | Verifies or rejects partner bank payment UTR proof. |
| `GET` | `/invoices/:statementId/verification` | Admin | Returns dual-admin verification approvals and checklist. |
| `GET` | `/invoices/:id/details` | Admin | Detailed statement balance analysis. |
| `POST` | `/invoices/consolidate` | Admin | Consolidates unbilled statements into a formal invoice. |
| `GET` | `/invoices/:id` | Admin | Retrieves statement by numeric ID. |
| `POST` | `/invoices/generate` | Admin | Generates periodic statement for a company month/year. |
| `POST` | `/invoices/:statementId/verify` | Admin | Approves or rejects billing statement during audit review. |
| `POST` | `/invoices/:statementId/publish` | Admin | Publishes verified statement to partner portal. |

### Payloads

#### `POST /invoices/consolidate`
- **Request Body:**
```json
{
  "company_id": 5,
  "start_date": "2026-10-01",
  "end_date": "2026-10-31"
}
```

#### Dual-Admin Statement Verification (`POST /invoices/:statementId/verify`)
```json
{
  "status": "approved",
  "comments": "Audited against trip toll logs and GPS distance telemetry."
}
```

#### Admin Verify Payment Proof (`POST /invoices/tax-invoices/:invoiceId/verify-payment`)
```json
{
  "action": "approve",
  "notes": "Bank transfer credited in platform current account."
}
```

---

## 14. Geolocation, Pincode & Places Proxy

Mounted under: `/api/v1/geo`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/geo/pincode/:pincode` | Public | Resolves Indian postal PIN code to state, district, and post office list. |
| `GET` | `/geo/places/autocomplete` | Public | Google Places autocomplete proxy for address suggestions. |
| `POST` | `/geo/estimate-route` | Public | Calculates driving distance (km) and estimated duration (minutes). |

### Payloads

#### `POST /geo/estimate-route`
- **Request Body:**
```json
{
  "origin_lat": 10.1556,
  "origin_lng": 76.3917,
  "dest_lat": 10.0159,
  "dest_lng": 76.3419
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Route estimated successfully",
  "data": {
    "distance_km": 28.4,
    "duration_minutes": 52,
    "polyline": "_p~iF~ps|U_ulLnnqC_mqN..."
  }
}
```

---

## 15. Executive Reports & PRD 5.5 Fleet Analytics

Mounted under: `/api/v1/reports` and `/api/v1/admin/reports`  
*Role required: `admin`*

| Method | Endpoint | Query Parameters | Description |
|---|---|---|---|
| `GET` | `/reports/metrics` | — | High-level executive KPI dashboard cards. |
| `GET` | `/reports/billing-issues` | `company_id`, `from_date`, `to_date` | Identifies disputed invoices, overdue balances, and UTR delays. |
| `GET` | `/reports/driver-delays` | `threshold_minutes`, `limit` | Detects transit delay patterns and ETA variance by driver. |
| `GET` | `/reports/company-performance` | `metric`, `from_date`, `to_date` | Revenue contribution, order volume, and cancellation rates. |
| `GET` | `/reports/driver-payouts` | `from_date`, `to_date`, `status` | Aggregates driver earnings, toll reimbursements, and deductions. |
| `GET` | `/reports/trips` | `status`, `company_id`, `driver_id` | Detailed exportable trip summary ledger. |
| `GET` | `/reports/orders` | `status`, `source`, `from_date`, `to_date` | Order lifecycle conversion and rejection audit metrics. |
| `GET` | `/reports/driver-work` | `driver_id`, `from_date`, `to_date` | Shift utilization, online hours, and trip fulfillment rate. |

#### Sample Response (`GET /reports/metrics`)
```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": {
    "active_orders_today": 34,
    "in_transit_trips": 12,
    "online_drivers": 48,
    "total_revenue_this_month": 482500.00,
    "unresolved_billing_issues": 3
  }
}
```

---

## 16. Immutable Audit Trail & System Activity Logs

Mounted under: `/api/v1/admin/audit-logs` and `/api/v1/audit-logs`  
*Role required: `admin`*

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/admin/audit-logs` | Admin | Paginated security log of sensitive mutations (wallet, KYC, status, orders). |
| `GET` | `/admin/audit-logs/:entityType/:entityId` | Admin | Chronological change history for a specific entity (e.g. `order/108`). |

#### Query Parameters (`GET /admin/audit-logs`)
- `entity_type` *(optional)*: `"driver"` | `"order"` | `"wallet"` | `"company"` | `"trip"`
- `action` *(optional)*: `"create"` | `"update"` | `"delete"` | `"verify"` | `"reimburse"` | `"adjust"`
- `actor_id` *(optional)*: Numeric ID of user who executed the action
- `limit` *(default: 50)*: Number of log events per page

#### Sample Response (`GET /admin/audit-logs`)
```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": [
    {
      "id": 1402,
      "actor_id": 1,
      "actor_email": "admin@hired.com",
      "action": "wallet_adjust",
      "entity_type": "driver_wallet",
      "entity_id": "14",
      "details": {
        "amount": 500.0,
        "category": "incentive_bonus",
        "reason": "Top performer Diwali incentive for zero-cancellation week"
      },
      "ip_address": "192.168.1.10",
      "created_at": "2026-10-31T07:25:00.000Z"
    }
  ]
}
```

---

## 17. Dynamic OTP Engine

Mounted under: `/api/v1/otps`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/otps/generate` | Public | Issues cryptographic 6-digit one-time password for verification flows. |
| `POST` | `/otps/verify` | Public | Validates OTP against specified operational purpose and user or trip context. |

### Payloads

#### `POST /otps/generate`
- **Request Body:**
```json
{
  "purpose": "trip_close",
  "user_id": 14,
  "trip_id": 201
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "OTP generated and dispatched successfully",
  "data": {
    "purpose": "trip_close",
    "expires_at": "2026-10-31T07:35:00.000Z"
  }
}
```

#### `POST /otps/verify`
- **Request Body:**
```json
{
  "purpose": "trip_close",
  "otp_code": "649102",
  "user_id": 14,
  "trip_id": 201
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "data": {
    "valid": true,
    "purpose": "trip_close"
  }
}
```

---

## 18. Related Documentation & Verification Scorecard

- [docs/security.md](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/security.md) — Complete 15-Item Security Audit Register & Cryptographic Hardening Roadmap.
- [docs/architecture.md](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/architecture.md) — Modular Monolith Architecture, RBAC Specification, and Database ERD.
