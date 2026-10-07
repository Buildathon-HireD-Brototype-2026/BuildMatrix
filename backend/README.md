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
   - Enforces format, length, min/max, and custom regex rules.
   - Automatically strips unrecognized or malicious properties (`whitelist: true`).
2. **Layer 2: Service-Level Validation (`Service` classes)**
   - Uniqueness checks, status transition guards, and business logic validations.
   - Centralized message variables used from `shared/constants/messages.ts`.
3. **Layer 3: Database Schema Constraints (`PostgreSQL`)**
   - `UNIQUE`, `NOT NULL`, foreign keys, and `CHECK` constraints across schema migrations.

---

## 🗄️ Database Migrations

Database migrations are located in `src/shared/database/migrations/`:
- `001_initial_schema.sql`: Core tables (`users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll`).
- `002_driver_documents.sql`: Compliance documents upload and verification table.
- `003_two_person_verification.sql`: Dual-admin invoice verification audit trail.
- `004_review_feedback_schema_enhancements.sql`: ETA & distance estimations, rejection audit fields, driver availability calendar, report generation logs, and dynamic unassigned trip lifecycle with selfies.

---

## 🧪 Testing

```bash
# Run all unit and integration tests
npm test

# Run tests with coverage
npm run test:cov

# Run specific module tests
npx jest src/modules/orders src/modules/trips
```
