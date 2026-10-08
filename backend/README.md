# 🚚 HireD TMS - Backend API

Modular monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL (Neon Postgres)** for the HireD Transportation Management System.

---

## ⚡ Quick Start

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

👉 Interactive API Docs (Swagger): **[http://localhost:5000/api/docs](http://localhost:5000/api/docs)**

---

## 📂 Project & Folder Structure

The backend follows a domain-driven **Modular Monolith** pattern. Each domain module encapsulates its own controller, service, repository, model, validation DTOs, routes, and types.

```text
backend/
├── src/
│   ├── app.module.ts              # Root NestJS application module registry
│   ├── main.ts                    # App bootstrap, Swagger configuration, global pipes
│   │
│   ├── modules/                   # Domain Feature Modules
│   │   ├── auth/                  # Authentication, JWT login/register, token refresh
│   │   │   ├── controller/
│   │   │   ├── model/
│   │   │   ├── repository/
│   │   │   ├── routes/
│   │   │   ├── service/
│   │   │   ├── types/
│   │   │   └── validation/
│   │   ├── companies/             # B2B Enterprise Client management & revenue splits
│   │   │   ├── controller/
│   │   │   ├── model/
│   │   │   ├── repository/
│   │   │   ├── routes/
│   │   │   ├── service/
│   │   │   ├── types/
│   │   │   └── validation/
│   │   ├── drivers/               # Driver onboarding compliance, documents & availability
│   │   │   ├── controller/
│   │   │   ├── model/
│   │   │   ├── repository/
│   │   │   ├── routes/
│   │   │   ├── service/
│   │   │   ├── types/
│   │   │   └── validation/
│   │   ├── expenses/              # Operational & company expense tracking
│   │   ├── invoices/              # Monthly statements & dual-admin invoice verification
│   │   ├── orders/                # B2B transport order intake, estimations & lifecycle
│   │   ├── otps/                  # 6-digit numeric OTP generation, verification & throttling
│   │   ├── payroll/               # Automated driver vs company revenue share calculations
│   │   ├── reports/               # Operational reporting & export logs
│   │   ├── trips/                 # Dynamic driver assignment, selfies & OTP execution
│   │   ├── users/                 # System actors, RBAC roles & company associations
│   │   └── wallet/                # Driver digital wallet balances & ledger transactions
│   │
│   └── shared/                    # Shared Infrastructure & Utilities
│       ├── config/                # Environment configuration schemas
│       ├── constants/             # Centralized message variables & error codes
│       ├── database/              # PostgreSQL client pool & schema migrations
│       │   ├── migrations/        # SQL migration scripts (001 - 004)
│       │   ├── seeders/           # Initial demo seed scripts
│       │   └── pool.ts            # pg connection pooling with SSL support
│       ├── filters/               # Global HTTP exception filters
│       ├── guards/                # JwtAuthGuard, RolesGuard (RBAC)
│       ├── interceptors/          # Response transformation & performance timing
│       ├── mail/                  # Mailer client configuration
│       ├── middleware/            # HTTP logging middleware
│       ├── storage/               # File uploads & secure local/cloud storage service
│       └── utils/                 # Cryptography, formatting, date helpers
│
├── test/                          # End-to-End integration test suites
├── neon.ts                        # Neon Postgres connection config
├── nest-cli.json                  # NestJS CLI configuration
├── package.json                   # Dependencies, scripts & metadata
└── tsconfig.json                  # TypeScript compiler settings
```

---

## 🛡️ 3-Layer Validation Architecture

```text
HTTP Request ──► [ Layer 1: DTO Validation ] ──► [ Layer 2: Service Rules ] ──► [ Layer 3: DB Constraints ]
```

1. **Layer 1: DTO Validation (`class-validator` & NestJS `ValidationPipe`)**
<<<<<<< HEAD
   - Enforces format, length, and regex rules (e.g. `@Matches` for names & 10–15 digit phone numbers).
   - **Driver Registration**: `phone` is strictly required (`@Matches(/^\+?[1-9]\d{9,14}$/)`), while `email` is optional (`@IsOptional()`, `@IsEmail()`).
   - **Company Creation**: `email` is strictly required (`@IsNotEmpty()`, `@IsEmail()`).
=======
<<<<<<< HEAD
   - Enforces format, length, min/max, and custom regex rules.
>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)
   - Automatically strips unrecognized or malicious properties (`whitelist: true`).
2. **Layer 2: Service-Level Validation (`AuthService` & `CompaniesService`)**
   - **Driver Unique Key**: Strictly `phone`. Pre-flight duplicate check against normalized 10-digit mobile numbers; throws `409 ConflictException` (`DRIVER_PHONE_EXISTS`). Driver email does not block registration.
   - **Admin/Partner Unique Key**: Strictly `email`. Pre-flight case-insensitive conflict check for web portal accounts.
   - **Company Creation Unique Key**: Strictly `email`. Duplicate company email throws `409 ConflictException` (`COMPANY_EMAIL_EXISTS`).
   - Input normalization (trims strings, lowercases emails) & Argon2 password hashing.
3. **Layer 3: Database Schema Constraints (`PostgreSQL`)**
<<<<<<< HEAD
=======
   - `UNIQUE`, `NOT NULL`, foreign keys, and `CHECK` constraints across schema migrations.
=======
   - Enforces format, length, and regex rules (e.g. `@Matches` for names & 10–15 digit phone numbers).
   - **Driver Registration**: `phone` is strictly required (`@Matches(/^\+?[1-9]\d{9,14}$/)`), while `email` is optional (`@IsOptional()`, `@IsEmail()`).
   - **Company Creation**: `email` is strictly required (`@IsNotEmpty()`, `@IsEmail()`).
   - Automatically strips unrecognized or malicious properties (`whitelist: true`).
2. **Layer 2: Service-Level Validation (`AuthService` & `CompaniesService`)**
   - **Driver Unique Key**: Strictly `phone`. Pre-flight duplicate check against normalized 10-digit mobile numbers; throws `409 ConflictException` (`DRIVER_PHONE_EXISTS`). Driver email does not block registration.
   - **Admin/Partner Unique Key**: Strictly `email`. Pre-flight case-insensitive conflict check for web portal accounts.
   - **Company Creation Unique Key**: Strictly `email`. Duplicate company email throws `409 ConflictException` (`COMPANY_EMAIL_EXISTS`).
   - Input normalization (trims strings, lowercases emails) & Argon2 password hashing.
3. **Layer 3: Database Schema Constraints (`PostgreSQL`)**
>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)
   - Partial unique index `idx_users_driver_phone_unique` on normalized 10-digit mobile number for `role = 'driver'`.
   - Partial unique index `idx_users_admin_partner_email` on `email` for `role IN ('admin', 'partner')`.
   - Unique index `idx_companies_email_unique` and `NOT NULL` constraint on `companies(email)`.
   - Foreign key constraints with explicit `ON DELETE CASCADE` or `RESTRICT` actions.
<<<<<<< HEAD
=======
>>>>>>> f84678c0 (feat: Implement strict uniqueness validation for drivers and companies)
>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)

---

## 🗄️ Database Migrations

<<<<<<< HEAD
```text
backend/
├── src/
│   ├── modules/            # Core feature modules (auth, drivers, trips, orders, payroll, wallet, etc.)
│   ├── shared/             # Global filters, interceptors, database pool, & migration utilities
│   ├── main.ts             # App bootstrap, Swagger UI, & global pipes
│   └── app.module.ts       # Module registry
├── .env                    # Environment secrets (git-ignored)
└── neon.ts                 # Neon Postgres config-as-code
```
=======
<<<<<<< HEAD
Database migrations are located in `src/shared/database/migrations/`:
- `001_initial_schema.sql`: Core tables (`users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll`).
- `002_driver_documents.sql`: Compliance documents upload and verification table.
- `003_two_person_verification.sql`: Dual-admin invoice verification audit trail.
- `004_review_feedback_schema_enhancements.sql`: ETA & distance estimations, rejection audit fields, driver availability calendar, report generation logs, and dynamic unassigned trip lifecycle with selfies.
>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)

---

## 🗄️ Database Commands & Migrations

- **Run Migrations**: `npm run db:migrate` *(Automatic on server start)*
- **Seed Demo Data**: `npm run db:seed`

### Migration History
- `001_initial_schema.sql`: Initial TMS core tables (users, companies, drivers, orders, trips, wallets).
- `002_driver_documents_upload_metadata.sql`: Driver document metadata and storage references.
- `003_be004_financial_schema.sql`: Financial payroll records, invoices, statements, and dual-admin verifications.
- `004_auth_strict_uniqueness_validation.sql`: Role-based strict uniqueness (driver phone unique, nullable driver email, company email NOT NULL & unique).

<<<<<<< HEAD
=======
# Run specific module tests
npx jest src/modules/orders src/modules/trips
=======
```text
backend/
├── src/
│   ├── modules/            # Core feature modules (auth, drivers, trips, orders, payroll, wallet, etc.)
│   ├── shared/             # Global filters, interceptors, database pool, & migration utilities
│   ├── main.ts             # App bootstrap, Swagger UI, & global pipes
│   └── app.module.ts       # Module registry
├── .env                    # Environment secrets (git-ignored)
└── neon.ts                 # Neon Postgres config-as-code
```

---

## 🗄️ Database Commands & Migrations

- **Run Migrations**: `npm run db:migrate` *(Automatic on server start)*
- **Seed Demo Data**: `npm run db:seed`

### Migration History
- `001_initial_schema.sql`: Initial TMS core tables (users, companies, drivers, orders, trips, wallets).
- `002_driver_documents_upload_metadata.sql`: Driver document metadata and storage references.
- `003_be004_financial_schema.sql`: Financial payroll records, invoices, statements, and dual-admin verifications.
- `004_auth_strict_uniqueness_validation.sql`: Role-based strict uniqueness (driver phone unique, nullable driver email, company email NOT NULL & unique).

>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)
---

## 🔑 Auth Portals & Response Format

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
<<<<<<< HEAD
=======
>>>>>>> f84678c0 (feat: Implement strict uniqueness validation for drivers and companies)
>>>>>>> cfbba4fd (feat: Implement strict uniqueness validation for drivers and companies)
```
