# 🚚 HireD TMS — Backend API Server

The **HireD Backend API** is an enterprise-grade Modular Monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL**. It serves as the central business logic, persistence, and authorization engine for the HireD Transportation Management System ecosystem.

---

## 📑 Table of Contents

- [1. Purpose & Core Responsibilities](#1-purpose--core-responsibilities)
- [2. Technology Stack](#2-technology-stack)
- [3. Modular Monolith Architecture & Folder Structure](#3-modular-monolith-architecture--folder-structure)
- [4. Prerequisites](#4-prerequisites)
- [5. Environment Configuration](#5-environment-configuration)
- [6. Installation & Development](#6-installation--development)
- [7. Database Schema, Migrations & Seeding](#7-database-schema-migrations--seeding)
- [8. API Conventions & Core Endpoint Catalogue](#8-api-conventions--core-endpoint-catalogue)
- [9. Testing & Quality Assurance](#9-testing--quality-assurance)
- [10. Troubleshooting & Common Issues](#10-troubleshooting--common-issues)
- [11. Related Documentation](#11-related-documentation)

---

## 1. Purpose & Core Responsibilities

The HireD backend is responsible for:

- **Identity & Access Management (IAM)**: Role-based access control (RBAC) supporting `admin`, `partner` (corporate B2B clients), and `driver` roles with short-lived JWT access tokens and rotatable refresh tokens.
- **Dynamic OTP Engine**: 6-digit numeric OTP generation, SMS delivery simulation, rate throttling, and an admin-configurable demo bypass toggle.
- **Order & Dispatch Lifecycle**: Intake of transport requests, automated distance/time estimations, vehicle matching, and driver assignment.
- **Immutable Snapshots**: Capturing frozen company and driver profile snapshots into JSONB at the exact moment of trip creation/assignment to maintain historical audit integrity.
- **Settlement & Driver Wallet**: Automatically calculating driver vs. company revenue splits (e.g. 30% driver / 70% company) and crediting the driver's digital wallet upon OTP-verified trip completion.
- **Compliance & KYC Dossier Review**: Secure storage and verification of driver driving licenses, Aadhaar cards, PAN cards, and vehicle registration documents.
- **Dual-Admin Invoicing**: Multi-signature approval requirements ensuring corporate invoices must be verified by two independent administrators prior to settlement.

---

## 2. Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Framework** | NestJS 10 | Progressive Node.js modular framework |
| **Language** | TypeScript 5.3+ | Strict typing, decorators, and modern ES features |
| **Database** | PostgreSQL 14+ | Relational persistence with connection pooling (`pg`) |
| **SQL Fallback** | In-Memory Database | Built-in fallback database that ensures offline testing continuity |
| **Cryptography** | Argon2 / Bcrypt | Secure password hashing |
| **Documentation** | OpenAPI 3.0 (Swagger) | Interactive API exploration at `/api/docs` |
| **Storage** | Cloudflare R2 / AWS S3 | S3-compatible document uploads with pre-signed read URLs |
| **Validation** | class-validator & class-transformer | Strict DTO validation pipes |
| **Testing** | Jest & Supertest | Comprehensive unit and integration test suite |

---

## 3. Modular Monolith Architecture & Folder Structure

The backend is structured into domain modules where each module owns its own Controller, Service, Repository, DTOs, and Model:

```text
backend/
├── src/
│   ├── config/                      # Configuration loaders (database, jwt, app, mail)
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   └── jwt.config.ts
│   │
│   ├── modules/                     # Domain Feature Modules
│   │   ├── auth/                    # Login, token refresh, forgot-password, RBAC
│   │   ├── companies/               # B2B partners, lifecycle status, revenue shares
│   │   ├── drivers/                 # Driver profiles, compliance docs, KYC inspection
│   │   ├── expenses/                # Operational expenses (tolls, fuel, maintenance)
│   │   ├── geo/                     # Pincode caching, postal lookup & Places proxy
│   │   ├── health/                  # Health check & system status endpoints
│   │   ├── invoices/                # Monthly corporate billing & dual-admin verification
│   │   ├── orders/                  # Transport orders, route estimation & dispatch
│   │   ├── otps/                    # 6-digit OTP generation, verification & throttling
│   │   ├── payroll/                 # Automated settlement ledger & revenue split calculations
│   │   ├── reports/                 # Operational reporting and export services
│   │   ├── settings/                # System settings & Driver OTP bypass controls
│   │   ├── trips/                   # Trip lifecycle (ongoing, selfies, OTP completion)
│   │   ├── users/                   # System user directory & credentials
│   │   └── wallet/                  # Driver digital wallet balances & ledger transactions
│   │
│   ├── shared/                      # Cross-Cutting Infrastructure
│   │   ├── constants/               # Standardized error codes & messages
│   │   ├── database/                # Database pool, 37 migrations (001-035), seeders
│   │   │   ├── migrations/          # 37 incremental SQL migration scripts
│   │   │   ├── seeders/             # Initial demo database seeder
│   │   │   ├── migrate.ts           # Schema migration runner
│   │   │   └── pool.ts              # pg Pool with built-in in-memory fallback
│   │   ├── filters/                 # Global HttpExceptionFilter
│   │   ├── guards/                  # JwtAuthGuard, RolesGuard
│   │   ├── interceptors/            # TransformInterceptor (standard JSON response envelope)
│   │   ├── mail/                    # Nodemailer SMTP email service
│   │   ├── notifications/           # Push notification dispatcher (Expo Push API)
│   │   ├── storage/                 # R2/S3 object storage client
│   │   └── utils/                   # Cryptography, password, and reference code utilities
│   │
│   ├── app.module.ts                # Root application module registering domain modules
│   └── main.ts                      # Bootstrap file (pipes, CORS, Swagger, port binding)
│
├── uploads/                         # Local fallback storage directory for uploaded files
├── package.json
└── tsconfig.json
```

---

## 4. Prerequisites

- **Node.js**: `v20.x` LTS or `v22.x` (v18+ supported).
- **npm**: `v9.x` or higher.
- **PostgreSQL**: `v14+` database. *(Optional: An in-memory database automatically activates if PostgreSQL is unavailable, enabling instant zero-config testing).*

---

## 5. Environment Configuration

Copy the example file to `.env`:

```bash
cp .env.example .env
```

### Environment Variables Reference

#### Required Variables
These variables must be configured for the backend to start and authenticate users:

| Variable | Example Value | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/BuildMatrix_hired_db` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | `your_jwt_access_secret_min_32_chars` | Secret key used to sign access JWTs |
| `JWT_REFRESH_SECRET` | `your_jwt_refresh_secret_min_32_chars` | Secret key used to sign refresh JWTs |

#### Optional / Non-Required Variables (With Defaults / Fallbacks)
These variables have pre-configured defaults in code or activate optional integrations:

| Variable | Default / Fallback | Purpose |
|---|---|---|
| `PORT` | `5000` | Port on which the HTTP server listens |
| `NODE_ENV` | `development` | Runtime environment (`development`, `production`, `test`) |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Lifetime of access tokens |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Lifetime of refresh tokens |
| `MAX_FILE_SIZE` | `5242880` (5MB) | Maximum file upload size in bytes |
| `UPLOAD_DIR` | `uploads/driver-documents` | Local directory for uploaded files |
| `SMTP_HOST` | `smtp.gmail.com` | SMTP email server hostname |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_USER` | `your_email@gmail.com` | SMTP username / email address |
| `SMTP_PASS` | `your_app_password` | SMTP password or app password |
| `SMTP_FROM` | `"HireD Support <noreply@hired.com>"` | Outgoing sender header |
| `R2_ACCOUNT_ID` | `your_cloudflare_account_id` | Cloudflare R2 Account ID |
| `R2_ACCESS_KEY_ID` | `your_r2_access_key_id` | R2 storage access key |
| `R2_SECRET_ACCESS_KEY` | `your_r2_secret_access_key` | R2 storage secret key |
| `R2_BUCKET_NAME` | `hired-documents` | Bucket name for document files |
| `GOOGLE_MAPS_API_KEY` | `AIza...` | Google Maps API key (server-side address autocomplete proxy) |

---

## 6. Installation & Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Infisical Secrets Setup (Recommended)

The backend is pre-configured with `.infisical.json` and `.infisical.yaml` for centralized secret management.

1. **Install Infisical CLI** (if not already installed):
   - **Windows**: `winget install Infisical.Infisical` or `npm install -g @infisical/cli`
   - **macOS**: `brew install infisical/get-cli/infisical`
   - **Linux**: `curl -1sLf 'https://dl.cloudsmith.io/public/infisical/infisical-cli/setup.deb.sh' | sudo -E bash && sudo apt-get install -y infisical`
2. **Authenticate with Vault**:
   ```bash
   infisical login
   ```
3. **Pull Local `.env` (Optional / Offline)**:
   ```bash
   npm run env:pull
   ```

### 3. Run in Development Mode

```bash
# Recommended: Dev mode with Infisical secrets injection (auto-migrates on startup)
npm run dev:infisical

# Standalone dev with local .env file
npm run start:dev
```

### 4. Production Build & Execution

```bash
# Compile TypeScript to dist/
npm run build

# Run compiled production server
npm run start:prod
```

---

## 7. Database Schema, Migrations & Seeding

Migrations are located in `src/shared/database/migrations/` and run in strict numerical order.

> [!NOTE]
> **Auto-Migration on Boot — No Manual Seeding Required**:
> Running **`npm run dev:infisical`** automatically executes all pending database migrations on startup (`await runMigration()` in `src/main.ts`).
> Seeding (`npm run db:seed`) is **not needed** because the database already contains all required initial data.

<details>
<summary>Manual Utilities (Optional / Clean DB Setup Only)</summary>

If you are initializing a brand-new local PostgreSQL instance from scratch:

```bash
# Execute all schema migrations manually
npm run db:migrate

# Seed demo development data (only if starting with empty DB)
npm run db:seed
```
</details>

### Migration History

| # | Migration File | Description |
|---|---|---|
| `001` | `001_initial_schema.sql` | Base schema: `users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll` |
| `002` | `002_driver_documents_upload_metadata.sql` | Document upload metadata and file path tracking (`original_filename`, `stored_filename`, `file_size`) |
| `003` | `003_be004_financial_schema.sql` | Financial ledger statements and settlement transactions |
| `004` | `004_auth_strict_uniqueness_validation.sql` | Strict phone (drivers) and email (admins/companies) uniqueness constraints |
| `005` | `004_review_feedback_schema_enhancements.sql` | Driver calendar, rejection notes, pre-trip selfie fields |
| `006` | `005_company_documents.sql` | Corporate registration and tax document storage |
| `007` | `006_company_documents_constraints.sql` | Company document type uniqueness constraints |
| `008` | `007_driver_kyc_onboarding_schema.sql` | Multi-step driver KYC dossier tracking |
| `009` | `008_postal_pincode_cache.sql` | Indian postal pincode cache for instant city/state resolution |
| `010` | `009_company_lifecycle_status.sql` | Company lifecycle status tracking (`under_review`, `active`, `suspended`) |
| `011` | `010_system_settings.sql` | Dynamic driver signup OTP bypass toggle & demo OTP settings |
| `012` | `011_driver_nominee_phone.sql` | Nominee contact fields on driver profiles |
| `013` | `012_driver_push_token.sql` | Push notification device token storage |
| `014` | `013_orders_company_enhancements.sql` | Company order scheduling, delivery notes, and cancellation tracking |
| `015` | `014_trip_driver_snapshot.sql` | Immutable driver credential snapshot at assignment time |
| `016` | `015_public_reference_codes.sql` | Public alphanumeric identifiers (`ORD-1001`, `TRP-2001`) |
| `017` | `016_trip_company_snapshot_and_shares.sql` | Immutable company snapshot, revenue split rights & auto-wallet payout |
| `018` | `017_trip_closing_otp.sql` | Dynamic 6-digit trip closing OTP column on trips table for delivery verification |
| `019` | `018_platform_shares_and_payroll_schema.sql` | Platform vs driver revenue split percentages and amounts in payroll schema |
| `020` | `019_fix_historical_payroll_and_platform_shares.sql` | Repairs historical payroll records and aligns trip share calculations with applied rates |
| `021` | `020_reconcile_driver_wallets_for_completed_trips.sql` | Backfills and reconciles driver wallet balances and ledger transactions for completed trips |
| `022` | `021_monthly_statements_creator_and_verification.sql` | Statement creator tracking (`created_by`) and dual-admin verification guard |
| `023` | `022_invoices_statement_link.sql` | Direct relational foreign key linking invoices to monthly statements (`statement_id`) |
| `024` | `023_add_order_source.sql` | Tracks order intake origin (`b2b_portal` vs `admin_manual`) |
| `025` | `024_monthly_statements_published_metadata.sql` | Records statement publication timestamp (`published_at`) and releasing administrator (`published_by`) |
| `026` | `025_add_statement_financial_breakdowns.sql` | Adds aggregated statement breakdowns (`total_driver_share`, `total_platform_share`) |
| `027` | `026_align_statement_status_enum.sql` | Standardizes statement state machine: `draft` → `pending_verification` → `verified` → `published` |
| `028` | `027_standardize_trip_closed_status.sql` | Standardizes terminal trip state to `closed` per PRD state machine |
| `029` | `028_invoice_payment_submission.sql` | Corporate offline payment submission tracking (UTR number, payment receipt proof URL) |
| `030` | `029_statement_and_invoice_reference_codes.sql` | Public human-friendly reference codes for statements (`STM-XXXXXX`) and invoices (`INV-XXXXXX`) |
| `031` | `030_accurate_invoice_item_quantities.sql` | Aligns invoice line-item quantities and unit prices with actual statement trip totals |
| `032` | `031_create_audit_logs_table.sql` | Immutable audit log table recording platform events, entity diffs, and admin actions |
| `033` | `031_wallet_manual_adjustments_audit.sql` | Extends wallet transactions with admin manual adjustment audit tracking and provenance |
| `034` | `032_enforce_company_split_constraint.sql` | Check constraint enforcing `driver_share_percent + platform_share_percent = 100` |
| `035` | `033_trip_expenses_reimbursement.sql` | 1-click trip expense reimbursement status tracking and wallet transaction linking |
| `036` | `034_disable_strict_mode_otp_bypass.sql` | Disables strict OTP mode by default, activating demo OTP bypass mode for development |
| `037` | `035_drop_receiver_phone_from_orders.sql` | Drops unused and deprecated receiver_phone column from orders table |

---

## 8. API Conventions & Core Endpoint Catalogue

### Response Envelope Convention

All endpoints return a uniform JSON envelope:

#### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

#### Error Response
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Descriptive error message"
  }
}
```

### Token Refresh & Session Architecture

The backend implements a dual-mode session management strategy across all roles (`admin`, `partner`, `driver`):
- **Web Browsers (Admin & B2B Portals)**: Refresh tokens are transmitted and rotated via `HttpOnly`, `SameSite=Lax`, `Secure` browser cookies (`admin_refreshToken`, `company_refreshToken`). Browsers send refresh requests (`POST /api/v1/admin/refresh` or `POST /api/v1/company/refresh`) without a body (`body: {}`); the backend automatically extracts and validates the cookie, protecting against XSS token theft.
- **Mobile Native Applications (Driver App on iOS / Android)**: Native mobile apps receive the rotatable refresh token directly in the JSON response body (`data.refreshToken`) during login. The app stores it securely in device storage (`expo-secure-store`) and supplies it directly in the JSON body (`{ "refreshToken": "..." }`) when invoking `POST /api/v1/driver/refresh`.
- **Driver Web Mode**: When running the Driver app in web browser mode (`npm run web`), the backend also issues the `driver_refreshToken` `HttpOnly` cookie, enabling automatic cookie-based rotation in addition to the JSON payload.

### Core API Groups

| Domain | Method & Route | Access | Purpose |
|---|---|---|---|
| **Auth** | `POST /api/v1/auth/admin/login` | Public | Admin login |
| **Auth** | `POST /api/v1/auth/company/login` | Public | Corporate partner login |
| **Auth** | `POST /api/v1/driver/login` | Public | Driver phone & password login |
| **Auth** | `POST /api/v1/driver/send-otp` | Public | Send signup SMS OTP (or return bypass) |
| **Auth** | `POST /api/v1/driver/verify-otp` | Public | Verify signup OTP |
| **Auth** | `POST /api/v1/auth/refresh-token`| Public | Rotate JWT access token |
| **Settings**| `GET /api/v1/admin/settings` | Admin | Read platform settings |
| **Settings**| `PATCH /api/v1/admin/settings/driver-auth` | Admin | Toggle OTP bypass & set demo OTP |
| **Drivers** | `GET /api/v1/admin/drivers/kyc/queue` | Admin | Review pending driver KYC submissions |
| **Drivers** | `POST /api/v1/admin/drivers/kyc/:id/approve` | Admin | Approve KYC and activate driver |
| **Companies**| `GET /api/v1/companies` | Admin/Partner | List corporate client accounts |
| **Companies**| `PATCH /api/v1/companies/:id/split` | Admin | Update revenue split ratio |
| **Orders** | `POST /api/v1/orders` | Partner/Admin | Create new transport order |
| **Orders** | `PATCH /api/v1/orders/:id/assign` | Admin | Dispatch driver to order (creates trip) |
| **Trips** | `GET /api/v1/driver/trips` | Driver | Fetch driver assigned trips |
| **Trips** | `POST /api/v1/trips/:id/start` | Driver | Start trip after selfie verification |
| **Trips** | `POST /api/v1/trips/:id/complete` | Driver | Complete trip with closing OTP & auto-credit wallet |
| **Wallet** | `GET /api/v1/wallet/driver/:id` | Driver/Admin | Read wallet balance & transaction ledger |
| **Invoices**| `POST /api/v1/invoices/:id/verify` | Admin | Dual-admin verification signoff |

> Complete schema definitions, request bodies, and test payloads are available interactively at: **[http://localhost:5000/api/docs](http://localhost:5000/api/docs)**.

---

## 9. Testing & Quality Assurance

The backend includes a comprehensive Jest test suite with 14 test suites and 197 automated test cases covering authentication, company orders, driver KYC, and trips.

```bash
# Run all automated tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate code coverage report
npm run test:cov
```

---

## 10. Troubleshooting & Common Issues

### 1. Port 5000 Already in Use (`EADDRINUSE`)
If port 5000 is occupied by a previously running process:

```bash
# Windows PowerShell: Find and terminate process on port 5000
Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process -Force

# Linux / macOS:
lsof -ti:5000 | xargs kill -9
```

### 2. PostgreSQL Connection Failure
If your local PostgreSQL instance is stopped or credentials differ, the backend automatically logs:
```text
⚠️ PostgreSQL connection or password authentication failed at localhost:5432.
💡 Activated Built-in In-Memory Database Fallback for smooth execution!
```
The server will continue operating smoothly using the in-memory fallback.

### 3. Neon PostgreSQL SSL Mode Warning
When using Neon Serverless Postgres, ensure `?sslmode=require` or `?sslmode=verify-full` is specified in your `DATABASE_URL`.

---

## 11. Related Documentation

- 📖 **[Root Documentation](../README.md)**: Overall architecture, quick start, and onboarding.
- 📖 **[Admin Portal Documentation](../admin-portal/README.md)**: Web interface for dispatch and compliance.
- 📖 **[B2B Company Portal Documentation](../b2b-portal/README.md)**: Web interface for corporate orders.
- 📖 **[Driver App Documentation](../driver-app/README.md)**: Mobile app for trip execution and wallet.
- 📖 **[Roles & Permissions Guide](../docs/roles-and-permissions.md)**: RBAC architecture and data isolation rules.
- 📖 **[REST API Documentation](../docs/api-documentation.md)**: Complete endpoint catalogue and DTO schemas.
