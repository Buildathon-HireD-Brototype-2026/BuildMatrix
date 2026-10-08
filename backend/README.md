# ðŸšš HireD TMS - Backend API

Modular monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL (Neon Postgres)** for the HireD Transportation Management System.

---

## âš¡ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment (.env)
PORT=5000
DATABASE_URL=postgresql://postgres:password@localhost:5432/hired_db
JWT_SECRET=super_secret_jwt_key_hired_2026

# 3. Run development server (Auto-migrates DB schema on startup)
npm run start:dev
```

ðŸ‘‰ Interactive API Docs (Swagger): **[http://localhost:5000/api/docs](http://localhost:5000/api/docs)**

---

## ðŸ“‚ Project & Folder Structure

The backend follows a domain-driven **Modular Monolith** pattern. Each domain module encapsulates its own controller, service, repository, model, validation DTOs, routes, and types.

```text
backend/
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ app.module.ts              # Root NestJS application module registry
â”‚   â”œâ”€â”€ main.ts                    # App bootstrap, Swagger configuration, global pipes
â”‚   â”‚
â”‚   â”œâ”€â”€ modules/                   # Domain Feature Modules
â”‚   â”‚   â”œâ”€â”€ auth/                  # Authentication, JWT login/register, token refresh
â”‚   â”‚   â”‚   â”œâ”€â”€ controller/
â”‚   â”‚   â”‚   â”œâ”€â”€ model/
â”‚   â”‚   â”‚   â”œâ”€â”€ repository/
â”‚   â”‚   â”‚   â”œâ”€â”€ routes/
â”‚   â”‚   â”‚   â”œâ”€â”€ service/
â”‚   â”‚   â”‚   â”œâ”€â”€ types/
â”‚   â”‚   â”‚   â””â”€â”€ validation/
â”‚   â”‚   â”œâ”€â”€ companies/             # B2B Enterprise Client management & revenue splits
â”‚   â”‚   â”‚   â”œâ”€â”€ controller/
â”‚   â”‚   â”‚   â”œâ”€â”€ model/
â”‚   â”‚   â”‚   â”œâ”€â”€ repository/
â”‚   â”‚   â”‚   â”œâ”€â”€ routes/
â”‚   â”‚   â”‚   â”œâ”€â”€ service/
â”‚   â”‚   â”‚   â”œâ”€â”€ types/
â”‚   â”‚   â”‚   â””â”€â”€ validation/
â”‚   â”‚   â”œâ”€â”€ drivers/               # Driver onboarding compliance, documents & availability
â”‚   â”‚   â”‚   â”œâ”€â”€ controller/
â”‚   â”‚   â”‚   â”œâ”€â”€ model/
â”‚   â”‚   â”‚   â”œâ”€â”€ repository/
â”‚   â”‚   â”‚   â”œâ”€â”€ routes/
â”‚   â”‚   â”‚   â”œâ”€â”€ service/
â”‚   â”‚   â”‚   â”œâ”€â”€ types/
â”‚   â”‚   â”‚   â””â”€â”€ validation/
â”‚   â”‚   â”œâ”€â”€ expenses/              # Operational & company expense tracking
â”‚   â”‚   â”œâ”€â”€ invoices/              # Monthly statements & dual-admin invoice verification
â”‚   â”‚   â”œâ”€â”€ orders/                # B2B transport order intake, estimations & lifecycle
â”‚   â”‚   â”œâ”€â”€ otps/                  # 6-digit numeric OTP generation, verification & throttling
â”‚   â”‚   â”œâ”€â”€ payroll/               # Automated driver vs company revenue share calculations
â”‚   â”‚   â”œâ”€â”€ reports/               # Operational reporting & export logs
â”‚   â”‚   â”œâ”€â”€ trips/                 # Dynamic driver assignment, selfies & OTP execution
â”‚   â”‚   â”œâ”€â”€ users/                 # System actors, RBAC roles & company associations
â”‚   â”‚   â””â”€â”€ wallet/                # Driver digital wallet balances & ledger transactions
â”‚   â”‚
â”‚   â””â”€â”€ shared/                    # Shared Infrastructure & Utilities
â”‚       â”œâ”€â”€ config/                # Environment configuration schemas
â”‚       â”œâ”€â”€ constants/             # Centralized message variables & error codes
â”‚       â”œâ”€â”€ database/              # PostgreSQL client pool & schema migrations
â”‚       â”‚   â”œâ”€â”€ migrations/        # SQL migration scripts (001 - 004)
â”‚       â”‚   â”œâ”€â”€ seeders/           # Initial demo seed scripts
â”‚       â”‚   â””â”€â”€ pool.ts            # pg connection pooling with SSL support
â”‚       â”œâ”€â”€ filters/               # Global HTTP exception filters
â”‚       â”œâ”€â”€ guards/                # JwtAuthGuard, RolesGuard (RBAC)
â”‚       â”œâ”€â”€ interceptors/          # Response transformation & performance timing
â”‚       â”œâ”€â”€ mail/                  # Mailer client configuration
â”‚       â”œâ”€â”€ middleware/            # HTTP logging middleware
â”‚       â”œâ”€â”€ storage/               # File uploads & secure local/cloud storage service
â”‚       â””â”€â”€ utils/                 # Cryptography, formatting, date helpers
â”‚
â”œâ”€â”€ test/                          # End-to-End integration test suites
â”œâ”€â”€ neon.ts                        # Neon Postgres connection config
â”œâ”€â”€ nest-cli.json                  # NestJS CLI configuration
â”œâ”€â”€ package.json                   # Dependencies, scripts & metadata
â””â”€â”€ tsconfig.json                  # TypeScript compiler settings
```

---

## 🛡️ 3-Layer Validation Architecture

```text
HTTP Request ──► [ Layer 1: DTO Validation ] ──► [ Layer 2: Service Rules ] ──► [ Layer 3: DB Constraints ]
```

1. **Layer 1: DTO Validation (`class-validator` & NestJS `ValidationPipe`)**
   - Enforces format, length, and regex rules (for example `@Matches` for names and 10–15 digit phone numbers).
   - **Driver Registration**: `phone` is strictly required (`@Matches(/^\+?[1-9]\d{9,14}$/)`), while `email` is optional (`@IsOptional()`, `@IsEmail()`).
   - **Company Creation**: `email` is strictly required (`@IsNotEmpty()`, `@IsEmail()`).
   - Automatically strips unrecognized or malicious properties (`whitelist: true`).

2. **Layer 2: Service-Level Validation (`AuthService` & `CompaniesService`)**
   - **Driver Unique Key**: Strictly `phone`. Pre-flight duplicate check against normalized 10-digit mobile numbers; throws `409 ConflictException` (`DRIVER_PHONE_EXISTS`). Driver email does not block registration.
   - **Admin/Partner Unique Key**: Strictly `email`. Pre-flight case-insensitive conflict check for web portal accounts.
   - **Company Creation Unique Key**: Strictly `email`. Duplicate company email throws `409 ConflictException` (`COMPANY_EMAIL_EXISTS`).
   - Input normalization (trims strings, lowercases emails) and Argon2 password hashing.

3. **Layer 3: Database Schema Constraints (`PostgreSQL`)**
   - `UNIQUE`, `NOT NULL`, foreign keys, and `CHECK` constraints across schema migrations.
   - Partial unique index `idx_users_driver_phone_unique` on normalized 10-digit mobile numbers for `role = 'driver'`.
   - Partial unique index `idx_users_admin_partner_email` on `email` for `role IN ('admin', 'partner')`.
   - Unique index `idx_companies_email_unique` and `NOT NULL` constraint on `companies(email)`.
   - Foreign key constraints with explicit `ON DELETE CASCADE` or `RESTRICT` actions.

---

## 🗄️ Database Migrations

```text
backend/
├── src/
│   ├── modules/            # Core feature modules (auth, drivers, trips, orders, payroll, wallet, etc.)
│   ├── shared/             # Global filters, interceptors, database pool, & migration utilities
│   ├── main.ts             # App bootstrap, Swagger UI, & global pipes
│   └── app.module.ts       # Module registry
├── .env                    # Environment secrets (git-ignored)
├── neon.ts                 # Neon Postgres config-as-code
├── nest-cli.json           # NestJS CLI configuration
├── package.json            # Dependencies, scripts & metadata
├── tsconfig.json           # TypeScript compiler settings
└── test/                   # End-to-end integration test suites
```

Database migrations are located in `src/shared/database/migrations/`:
- `001_initial_schema.sql`: Core tables (`users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll`).
- `002_driver_documents.sql`: Compliance documents upload and verification table.
- `003_two_person_verification.sql`: Dual-admin invoice verification audit trail.
- `004_review_feedback_schema_enhancements.sql`: ETA & distance estimations, rejection audit fields, driver availability calendar, report generation logs, and dynamic unassigned trip lifecycle with selfies.
- `005_company_documents.sql`: Company compliance documents table, storage references, and metadata.
- `006_company_documents_constraints.sql`: Unique index `idx_unique_company_doc_type` on `(company_id, document_type)`.

---

## 🧪 Database Commands & Migrations

- **Run Migrations**: `npm run db:migrate` *(Automatic on server start)*
- **Seed Demo Data**: `npm run db:seed`

### Migration History
- `001_initial_schema.sql`: Initial TMS core tables (users, companies, drivers, orders, trips, wallets).
- `002_driver_documents_upload_metadata.sql`: Driver document metadata and storage references.
- `003_be004_financial_schema.sql`: Financial payroll records, invoices, statements, and dual-admin verifications.
- `004_auth_strict_uniqueness_validation.sql`: Role-based strict uniqueness (driver phone unique, nullable driver email, company email NOT NULL & unique).
- `005_company_documents.sql`: Company compliance documents table, storage references, and metadata.
- `006_company_documents_constraints.sql`: Unique index `idx_unique_company_doc_type` on `(company_id, document_type)`.

### Run Specific Module Tests
```bash
npx jest src/modules/orders src/modules/trips
```

---

## 🔐 Auth Portals & Response Format

| Portal | Base Route | Auth Method |
| :--- | :--- | :--- |
| **Admin** | `/api/v1/admin` | Email + Password (JWT) |
| **Company Partner** | `/api/v1/company` | Email + Password (JWT) |
| **Driver** | `/api/v1/driver` | Phone + OTP / Password (JWT) |

### Unified Response Format
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

---

## 🧪 Testing

```bash
# Run all unit and integration tests
npm test

# Run tests with coverage
npm run test:cov

# Run specific module tests
npx jest src/modules/companies
```

