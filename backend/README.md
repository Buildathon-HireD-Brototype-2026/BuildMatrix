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

## 🛡️ 3-Layer Validation Architecture

The backend uses a strict 3-layer validation model to guarantee data integrity and security:

```text
HTTP Request ──► [ Layer 1: DTO Validation ] ──► [ Layer 2: Service Rules ] ──► [ Layer 3: DB Constraints ]
```

1. **Layer 1: DTO Validation (`class-validator` & NestJS `ValidationPipe`)**
   - Enforces format, length, and regex rules (e.g. `@Matches` for names & 10–15 digit phone numbers).
   - Automatically strips unrecognized or malicious properties (`whitelist: true`).
2. **Layer 2: Service-Level Validation (`AuthService`)**
   - Pre-flight uniqueness checks (duplicate email & phone number detection).
   - Input normalization (trims strings, lowercases emails) & Argon2 password hashing.
3. **Layer 3: Database Schema Constraints (`PostgreSQL`)**
   - `UNIQUE`, `NOT NULL`, and foreign key constraints in schema migrations.

---

## 📂 Project Structure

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

## 🗄️ Database Commands

- **Run Migrations**: `npm run db:migrate` *(Automatic on server start)*
- **Seed Demo Data**: `npm run db:seed`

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
```
