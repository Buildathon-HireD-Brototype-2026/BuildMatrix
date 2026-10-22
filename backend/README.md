# 🚚 HireD TMS — Backend API Server

Enterprise-grade Modular Monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL** for the HireD Transportation Management System.

---

## ⚡ Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Choose Your Environment Mode

#### Mode A: Normal Run (Local `.env` file)
Create a `.env` file in `backend/`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hired_db
JWT_SECRET=super_secret_jwt_key_hired_2026
JWT_EXPIRES_IN=24h
CORS_ORIGIN=http://localhost:5173,http://localhost:5174,http://localhost:8081
```

Run the development server:
```bash
npm run start:dev
```

#### Mode B: Infisical Run (Centralized Secrets)
You can run using Infisical Secret Manager without maintaining local credentials:

- **Method 1: Direct Runtime Injection**
  ```bash
  npm run dev:infisical
  # Executes: infisical run -- npm run start:dev
  ```

- **Method 2: Pull Secrets from Infisical to `.env`**
  ```bash
  npm run env:pull
  npm run start:dev
  ```

---

## 📚 Interactive API Documentation (Swagger)

The backend exposes an interactive OpenAPI 3.0 Swagger interface:
👉 **[http://localhost:5000/api/docs](http://localhost:5000/api/docs)**

---

## 📂 Modular Monolith Architecture

The backend follows domain-driven modular boundaries. Each module encapsulates its own Controller, Service, Repository, DTOs, and Models.

```text
backend/src/
├── app.module.ts              # Root NestJS module registering all domain features
├── main.ts                    # Bootstrap with global pipes, filters, Swagger & CORS
├── config/                    # App, Database, JWT, Environment configurations
│
├── modules/                   # Domain Feature Modules
│   ├── auth/                  # Authentication, JWT login/register, token refresh
│   ├── companies/             # B2B enterprise partners & revenue split management
│   ├── drivers/               # Driver profile, compliance documents & KYC reviews
│   ├── expenses/              # Trip & vehicle operational expense management
│   ├── invoices/              # Monthly billing statements & dual-admin verification
│   ├── orders/                # B2B transport order intake, estimations & lifecycle
│   ├── otps/                  # 6-digit numeric OTP generation, verification & throttling
│   ├── payroll/               # Automated driver vs company revenue share calculations
│   ├── reports/               # Operational reporting & export logs
│   ├── settings/              # System settings & Driver OTP bypass controls
│   ├── trips/                 # Driver assignment, selfie validation & OTP closure
│   ├── users/                 # System users, staff accounts & RBAC roles
│   └── wallet/                # Driver digital wallet balances & ledger transactions
│
└── shared/                    # Shared Infrastructure
    ├── database/              # PostgreSQL client pool & schema migrations (001 - 010)
    │   ├── migrations/        # SQL migration scripts
    │   ├── seeders/           # Initial demo seed data
    │   └── pool.ts            # pg connection pool with auto in-memory SQL fallback
    ├── filters/               # Global HttpExceptionFilter
    ├── guards/                # JwtAuthGuard, RolesGuard (RBAC)
    ├── interceptors/          # TransformInterceptor (standard JSON response envelope)
    └── utils/                 # Response formatting and cryptography utilities
```

---

## 🗄️ Database Migrations

Database migrations execute automatically on server startup. You can also run them manually:
```bash
npm run db:migrate
```

| Migration | File | Description |
|---|---|---|
| `001` | `001_initial_schema.sql` | Core schema (`users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll`) |
| `002` | `002_driver_documents_upload_metadata.sql` | Driver compliance document upload tracking |
| `003` | `003_be004_financial_schema.sql` | Financial ledger and settlement transaction definitions |
| `004` | `004_auth_strict_uniqueness_validation.sql` | Strict phone uniqueness for drivers and email uniqueness for admin/partners |
| `005` | `004_review_feedback_schema_enhancements.sql` | Trip selfie verification, rejection feedback, and driver availability calendar |
| `006` | `005_company_documents.sql` | Company registration certificates and tax document storage |
| `007` | `006_company_documents_constraints.sql` | Unique document type constraints per company |
| `008` | `007_driver_kyc_onboarding_schema.sql` | Driver multi-step KYC dossier state tracking & verification reviews |
| `009` | `008_postal_pincode_cache.sql` | Pincode cache table for instant postal validation & district resolution |
| `010` | `009_company_lifecycle_status.sql` | Company lifecycle status tracking (`under_review`, `active`, etc.) |
| `011` | `010_system_settings.sql` | Platform settings (`driver_signup_otp_verification_enabled`, `driver_signup_demo_otp`) |

---

## 🌐 API Endpoints Reference

### 1. Authentication (`/api/v1/auth`, `/api/v1/driver`)

- `POST /api/v1/auth/admin/login` — Admin login with email & password.
- `POST /api/v1/auth/company/login` — B2B partner client login.
- `POST /api/v1/auth/driver/login` — Driver password login.
- `POST /api/v1/driver/send-otp` — Request 6-digit SMS OTP for driver mobile signup.
  - *Dynamic Bypass:* If OTP verification is disabled in system settings, returns `{ bypass: true, demoOtp: "123456", otpVerificationEnabled: false }`.
- `POST /api/v1/driver/verify-otp` — Verify 6-digit OTP code (accepts configured demo OTP when bypass mode is active).
- `POST /api/v1/driver/register` — Final profile creation for driver.
- `GET /api/v1/driver/auth-settings` — Public endpoint returning `{ otpVerificationEnabled, demoOtp }` for mobile UI adaptation.
- `POST /api/v1/auth/refresh-token` — Generate new access token using valid refresh token.
- `POST /api/v1/auth/logout` — Invalidate user token and session.

---

### 2. Platform Settings (`/api/v1/admin/settings`)

- `GET /api/v1/admin/settings` `[Bearer Admin]` — Retrieve all system settings including driver signup verification mode.
- `PATCH /api/v1/admin/settings/driver-auth` `[Bearer Admin]` — Update driver signup verification mode and demo OTP:
  ```json
  {
    "otpVerificationEnabled": false,
    "demoOtp": "123456"
  }
  ```

---

### 3. Drivers & KYC Verification (`/api/v1/drivers`, `/api/v1/admin/drivers`)

- `GET /api/v1/drivers/me` `[Bearer Driver]` — Fetch profile, vehicle status, and document verification state.
- `POST /api/v1/drivers/documents/upload` `[Bearer Driver]` — Upload license, Aadhaar, or PAN file.
- `GET /api/v1/admin/drivers/kyc/queue` `[Bearer Admin]` — Paginated queue of drivers pending compliance verification.
- `GET /api/v1/admin/drivers/kyc/:id` `[Bearer Admin]` — Complete dossier inspection with presigned document URLs.
- `POST /api/v1/admin/drivers/kyc/:id/approve` `[Bearer Admin]` — Approve driver KYC dossier and activate driver.
- `POST /api/v1/admin/drivers/kyc/:id/reject` `[Bearer Admin]` — Reject KYC submission with rejection reasons.

---

### 4. Companies & Revenue Splits (`/api/v1/companies`)

- `GET /api/v1/companies` `[Bearer Admin/Partner]` — List all B2B corporate partner companies.
- `POST /api/v1/companies` `[Bearer Admin]` — Create new corporate partner company.
- `PATCH /api/v1/companies/:id/split` `[Bearer Admin]` — Update revenue split ratio (`driver_share_percent` / `company_share_percent`).

---

### 5. Orders & Dispatch Lifecycle (`/api/v1/orders`)

- `POST /api/v1/orders` `[Bearer Admin/Partner]` — Submit transport service order.
- `GET /api/v1/orders` `[Bearer Admin/Partner]` — Filter and list orders (`pending`, `assigned`, `completed`).
- `PATCH /api/v1/orders/:id/assign` `[Bearer Admin]` — Dispatch driver to pending order.
- `POST /api/v1/orders/:id/cancel` `[Bearer Admin/Partner]` — Cancel order with cancellation reason.

---

### 6. Trips Execution & Verification (`/api/v1/trips`)

- `GET /api/v1/trips/active` `[Bearer Driver]` — Active assigned trip for the authenticated driver.
- `POST /api/v1/trips/:id/selfie` `[Bearer Driver]` — Mandatory driver pre-trip identity selfie upload.
- `POST /api/v1/trips/:id/start` `[Bearer Driver]` — Start trip after selfie verification.
- `POST /api/v1/trips/:id/complete` `[Bearer Driver]` — Complete trip with 6-digit closing OTP provided by client.
- `POST /api/v1/trips/:id/expenses` `[Bearer Driver]` — Log trip tolls, fuel, or parking receipts.

---

### 7. Invoices & Two-Person Verification (`/api/v1/invoices`)

- `GET /api/v1/invoices` `[Bearer Admin/Partner]` — List monthly corporate billing statements.
- `GET /api/v1/invoices/:id` `[Bearer Admin/Partner]` — View detailed invoice line items.
- `POST /api/v1/invoices/:id/verify` `[Bearer Admin]` — Dual-admin sign-off verification (requires approval by two distinct admins).

---

### 8. Driver Wallet & Payout Settlement (`/api/v1/wallet`)

- `GET /api/v1/wallet/balance` `[Bearer Driver]` — View current digital wallet balance.
- `GET /api/v1/wallet/transactions` `[Bearer Driver]` — Ledger statement of all trip credits, adjustments, and payouts.

---

## 🧪 Testing

```bash
# Run all unit and integration tests
npm test

# Run tests in watch mode
npm run test:watch

# Run test coverage report
npm run test:cov
```
