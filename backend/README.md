# HireD TMS Backend API Server

A modular monolith REST API built with **NestJS 10**, **TypeScript**, and **PostgreSQL (Neon Postgres)** for the **HireD Transportation Management System (TMS)**.

---

## 🛠️ Tech Stack & Architecture

- **Framework**: NestJS `^10.0.0` (Modular Monolith)
- **Database**: PostgreSQL 18 / Neon Postgres (with automatic schema migration & zero-downtime in-memory fallback)
- **Authentication**: JWT (`@nestjs/jwt`), Argon2 (`argon2`), & OTP Verification
- **API Documentation**: OpenAPI / Swagger UI (`@nestjs/swagger`)
- **Secret Management**: Infisical Integration & `.env` configuration
- **Type Safety**: Class Validator (`class-validator`) & Class Transformer (`class-transformer`)

---

## 📂 Project Structure

```text
backend/
├── src/
│   ├── config/              # Application & database configurations
│   ├── modules/
│   │   ├── auth/            # Multi-portal Auth (Admin, Company, Driver)
│   │   ├── companies/       # Company profiles & revenue split rules
│   │   ├── drivers/         # Driver records & document management
│   │   ├── expenses/        # Trip expenses & receipt logging
│   │   ├── invoices/        # Monthly statements & billing verifications
│   │   ├── orders/          # Transport orders & requests
│   │   ├── otps/            # OTP generation & verification
│   │   ├── payroll/         # Driver payout & company share calculations
│   │   ├── reports/         # System metrics & analytics
│   │   ├── trips/           # Trip dispatch, status, & completion
│   │   ├── users/           # User administration & role management
│   │   └── wallet/          # Driver wallet balances & transaction logs
│   ├── shared/
│   │   ├── constants/       # Messages & error codes
│   │   ├── database/        # Pool connection, schema migrations, & seeders
│   │   ├── filters/         # Global HTTP exception filters
│   │   ├── interceptors/    # Standardized response envelopes ({ success, data, message })
│   │   └── utils/           # Password hashing, OTP, & response utilities
│   ├── app.module.ts        # Main NestJS module aggregator
│   └── main.ts              # Application bootstrap & Swagger initialization
├── .env.example             # Environment variable template
├── .infisical.json          # Infisical secret management configuration
├── neon.ts                  # Neon Postgres config-as-code
└── nest-cli.json            # NestJS CLI compiler configuration
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: `v20.x` or later
- **PostgreSQL**: PostgreSQL 16+ or Neon Postgres instance

### 2. Installation
Navigate to the `backend` directory and install dependencies:
```bash
cd backend
npm install
```

### 3. Environment Configuration
Create a `.env` file inside `backend/`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/hired_db
JWT_SECRET=super_secret_jwt_key_hired_2026
JWT_EXPIRES_IN=24h
```
*(Note: If your database password contains special characters like `@`, URL-encode it, e.g. `Sidhu@1023` → `Sidhu%401023`).*

---

## 🗄️ Database Migrations & Seeding

### Automatic Migration
The application automatically checks and executes schema migrations on bootstrap (`src/main.ts`), creating all 14 required tables.

### Manual Commands
- **Run Schema Migrations**:
  ```bash
  npm run db:migrate
  ```
- **Seed Initial Demo Data**:
  ```bash
  npm run db:seed
  ```

---

## 🏃 Running the Application

- **Development Mode** (with hot-reload):
  ```bash
  npm run start:dev
  ```

- **Production Mode**:
  ```bash
  npm run build
  npm run start:prod
  ```

---

## 📚 API Documentation & Interactive Portal

Once the server is running, access the interactive Swagger OpenAPI UI at:
👉 **[http://localhost:5000/api/docs](http://localhost:5000/api/docs)**

### Standardized Response Envelope
All API endpoints follow a unified response structure:
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

---

## 🛡️ Secret Management (Infisical)

Pull environment variables dynamically from Infisical using the Node SDK helper:
```bash
npm run env:pull
```
Or run NestJS with Infisical secrets injected directly in memory:
```bash
npm run infisical:run
```

---

## 🔐 Authentication Portals

| Portal | Endpoints | Authentication |
| :--- | :--- | :--- |
| **Admin** | `/api/v1/admin/*` | Email + Password (JWT) |
| **Company Partner** | `/api/v1/company/*` | Email + Password (JWT) |
| **Driver** | `/api/v1/driver/*` | Phone + OTP / Password (JWT) |
