# 🚚 HireD — Enterprise Transportation Management System (TMS)

HireD is an enterprise-grade B2B Transportation Management System (TMS) designed to digitize and automate end-to-end logistics operations, transport execution, driver compliance, payout settlements, and corporate billing workflows.

---

## 📑 Table of Contents

1. [System Architecture & Ecosystem](#-system-architecture--ecosystem)
2. [Applications & Ports](#-applications--ports)
3. [Prerequisites](#-prerequisites)
4. [Running the System: Normal Mode (Local `.env`)](#-running-the-system-normal-mode-local-env)
5. [Running the System: Infisical Mode (Centralized Secrets)](#-running-the-system-infisical-mode-centralized-secrets)
6. [Database Schema & Migrations](#-database-schema--migrations)
7. [Comprehensive REST API Documentation](#-comprehensive-rest-api-documentation)
8. [Demo Accounts & Credentials](#-demo-accounts--credentials)
9. [Testing & Verification](#-testing--verification)

---

## 🏛️ System Architecture & Ecosystem

```text
                               ┌──────────────────────────────────────────────┐
                               │             PostgreSQL (Neon / Local)        │
                               │          + Built-in In-Memory Fallback       │
                               └──────────────────────▲───────────────────────┘
                                                      │
                                                      │ (SQL Pool)
                                                      ▼
                                       ┌──────────────────────────────┐
                                       │        HireD Backend         │
                                       │    NestJS Modular Monolith   │
                                       │    Port 5000 | API: /api/v1  │
                                       │    Swagger: /api/docs        │
                                       └──────▲────────▲────────▲─────┘
                                              │        │        │
                     ┌────────────────────────┘        │        └────────────────────────┐
                     │ (REST / JWT)                    │ (REST / JWT)                    │ (REST / JWT)
                     ▼                                 ▼                                 ▼
       ┌───────────────────────────┐     ┌───────────────────────────┐     ┌───────────────────────────┐
       │       Admin Portal        │     │        B2B Portal         │     │        Driver App         │
       │  React 19 + Vite + Tailwind│    │  React 19 + Vite + Tailwind│    │ React Native (Expo 57)    │
       │  Fleet & Compliance Mgmt  │     │   Enterprise Client Orders│     │  Trips, Selfies & Wallet  │
       │  Port: 5173               │     │   Port: 5174              │     │  Port: 8081 / Mobile      │
       └───────────────────────────┘     └───────────────────────────┘     └───────────────────────────┘
```

---

## 🌐 Applications & Ports

| Application | Technology | Default Port | Local URL | Description |
|---|---|---|---|---|
| **Backend API** | NestJS 10, TypeScript | `5000` | `http://localhost:5000` | Central REST API server & business logic |
| **Swagger API Docs** | OpenAPI 3.0 | `5000` | `http://localhost:5000/api/docs` | Interactive API explorer & tester |
| **Admin Portal** | React 19, Vite, TailwindCSS | `5173` | `http://localhost:5173` | Command center for fleet admins |
| **B2B Portal** | React 19, Vite, TailwindCSS | `5174` | `http://localhost:5174` | Corporate partner booking portal |
| **Driver App** | React Native, Expo 57 | `8081` | `http://localhost:8081` | Mobile application for drivers (Web/Native) |

---

## ⚙️ Prerequisites

Before getting started, make sure you have the following installed:

- **Node.js**: `v18.x`, `v20.x`, or `v22.x` LTS
- **npm**: `v9.x` or higher (comes with Node.js)
- **PostgreSQL**: `v14.x` or higher (Optional: backend includes automatic in-memory SQL fallback if local PostgreSQL is offline)
- **Infisical CLI**: Required **only** if you run using Infisical mode (`infisical run`)

---

## 🚀 Running the System: Normal Mode (Local `.env`)

### Step 1: Clone the Repository & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/Buildathon-HireD-Brototype-2026/BuildMatrix.git
cd BuildMatrix

# Install backend dependencies
cd backend && npm install

# Install admin-portal dependencies
cd ../admin-portal && npm install

# Install b2b-portal dependencies
cd ../b2b-portal && npm install

# Install driver-app dependencies
cd ../driver-app && npm install
cd ..
```

---

### Step 2: Configure Environment Files (`.env`)

Create `.env` files in each subproject directory:

#### 1. Backend (`backend/.env`)
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hired_db
JWT_SECRET=super_secret_jwt_key_hired_2026
JWT_EXPIRES_IN=24h
CORS_ORIGIN=http://localhost:5173,http://localhost:5174,http://localhost:8081
```

#### 2. Admin Portal (`admin-portal/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

#### 3. B2B Portal (`b2b-portal/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

#### 4. Driver App (`driver-app/.env`)
```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
```

---

### Step 3: Run Database Migrations & Seeds

```bash
cd backend

# Execute database migrations (001 - 010)
npm run db:migrate

# Seed demo users, companies, and drivers
npm run db:seed
```

> **Note:** The backend automatically runs all pending schema migrations on bootstrap (`npm run start:dev`), so manual migration execution is optional!

---

### Step 4: Start the Applications (Normal Mode)

Open separate terminal windows for each application:

```bash
# Terminal 1: Backend API Server
cd backend
npm run start:dev
# Running at http://localhost:5000 (Swagger docs: http://localhost:5000/api/docs)

# Terminal 2: Admin Portal
cd admin-portal
npm run dev
# Running at http://localhost:5173

# Terminal 3: B2B Corporate Portal
cd b2b-portal
npm run dev
# Running at http://localhost:5174

# Terminal 4: Driver Mobile Application
cd driver-app
npm run web
# Running at http://localhost:8081 (Or 'npm start' for Expo Go QR code on iOS/Android)
```

---

## 🔐 Running the System: Infisical Mode (Centralized Secrets)

[Infisical](https://infisical.com) is the open-source SecretOps platform used to securely inject credentials and environment variables across environments without committing sensitive `.env` files.

### Step 1: Install the Infisical CLI

Choose the installation command for your operating system:

- **Windows (Scoop)**:
  ```powershell
  scoop bucket add infisical https://github.com/Infisical/scoop-infisical.git
  scoop install infisical
  ```
- **Windows (npm global fallback)**:
  ```powershell
  npm install -g @infisical/cli
  ```
- **macOS (Homebrew)**:
  ```bash
  brew install infisical/get-cli/infisical
  ```
- **Linux (Debian/Ubuntu)**:
  ```bash
  curl -1sLf 'https://dl.cloudsmith.io/public/infisical/infisical-cli/setup.deb.sh' | sudo -E bash
  sudo apt-get update && sudo apt-get install -y infisical
  ```

---

### Step 2: Authenticate with Infisical

Login to your Infisical account via browser:

```bash
infisical login
```

The repository already includes `.infisical.json` project configuration linking workspace `b289696d-a97c-4a5a-8a52-f9f41ab4929c`.

---

### Step 3: Running with Infisical

You can use Infisical in either of two ways:

#### Option A: Direct Runtime Secret Injection (Zero Local `.env` Required)

Run applications directly with live secrets injected into the process memory:

```bash
# 1. Backend (NestJS with live Infisical secrets)
cd backend
npm run dev:infisical
# Executes: infisical run -- npm run start:dev

# 2. Admin Portal
cd admin-portal
npm run dev:infisical
# Executes: infisical run --env=front -- vite

# 3. B2B Portal
cd b2b-portal
npm run dev:infisical
# Executes: infisical run --env=front -- vite --port 5174

# 4. Driver App (Web)
cd driver-app
npm run web:infisical
# Executes: infisical run --env=front -- expo start --web
```

#### Option B: Export / Pull Secrets to Local `.env` Files

If you prefer having local `.env` files generated automatically from Infisical:

```bash
# Backend
cd backend
npm run env:pull

# Admin Portal
cd admin-portal
npm run pull:env

# B2B Portal
cd b2b-portal
npm run pull:env

# Driver App
cd driver-app
npm run pull:env
```

Once exported, you can run the applications using the standard `npm run dev` commands!

---

## 🗄️ Database Schema & Migrations

The database layer utilizes PostgreSQL with connection pooling and an automated schema migrator. Schema migrations are in `backend/src/shared/database/migrations/`:

| Migration File | Description |
|---|---|
| `001_initial_schema.sql` | Core domain tables (`users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll`) |
| `002_driver_documents_upload_metadata.sql` | Driver compliance document upload tracking & status verification |
| `003_be004_financial_schema.sql` | Atomic financial ledger and settlement transaction definitions |
| `004_auth_strict_uniqueness_validation.sql` | Phone uniqueness for drivers and email uniqueness for admin/partners |
| `004_review_feedback_schema_enhancements.sql` | Trip selfie verification, rejection feedback, and driver availability calendar |
| `005_company_documents.sql` | Company registration compliance certificates and tax document storage |
| `006_company_documents_constraints.sql` | Unique constraint enforcing single document type per company |
| `007_driver_kyc_onboarding_schema.sql` | Driver multi-step KYC dossier state tracking & verification reviews |
| `008_postal_pincode_cache.sql` | Pincode cache table for instant postal validation & district resolution |
| `009_company_lifecycle_status.sql` | Company onboarding lifecycle states (`draft`, `under_review`, `active`, `suspended`) |
| `010_system_settings.sql` | Platform system settings (Driver signup OTP verification toggle & demo OTP code) |

---

## 📖 Comprehensive REST API Documentation

### 🔗 Interactive Swagger UI
The backend provides full interactive API documentation powered by OpenAPI / Swagger:
👉 **[http://localhost:5000/api/docs](http://localhost:5000/api/docs)**

---

### Standard Response Envelope Format

All API responses follow a uniform JSON structure:

```json
// Success Response
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}

// Error Response
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed: Phone number is required",
  "error": "Bad Request",
  "timestamp": "2026-10-10T18:00:00.000Z",
  "path": "/api/v1/driver/send-otp"
}
```

---

### 1. Authentication & Onboarding APIs

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `POST` | `/api/v1/auth/admin/login` | Public | Admin portal credentials login | `{"email": "admin1@hired.com", "password": "password123"}` |
| `POST` | `/api/v1/auth/company/login` | Public | B2B partner client login | `{"email": "partner@apexlogistics.com", "password": "password123"}` |
| `POST` | `/api/v1/auth/driver/login` | Public | Driver password login | `{"phone": "9888877777", "password": "Password@123"}` |
| `POST` | `/api/v1/driver/send-otp` | Public | Request SMS OTP for mobile signup (dynamic bypass support) | `{"phone": "9888877777"}` |
| `POST` | `/api/v1/driver/verify-otp` | Public | Verify 6-digit OTP code (accepts demo OTP if bypass is active) | `{"phone": "9888877777", "otp_code": "123456"}` |
| `POST` | `/api/v1/driver/register` | Public | Complete driver registration profile | `{"name": "John Doe", "email": "john@driver.com", "phone": "9888877777", "password": "Password@123"}` |
| `GET` | `/api/v1/driver/auth-settings` | Public | Driver app discovery endpoint (checks if OTP verification is bypassed) | *None* |
| `POST` | `/api/v1/auth/refresh-token` | Public | Refresh expired JWT access token | `{"refreshToken": "..."}` |
| `POST` | `/api/v1/auth/logout` | Bearer | Invalidate active session & tokens | *None* |

> 💡 **Driver OTP Dynamic Bypass Mode:**
> When Admin disables OTP verification from the Admin Settings tab:
> - `POST /api/v1/driver/send-otp` skips SMS sending and returns `{ bypass: true, demoOtp: "123456", otpVerificationEnabled: false }`.
> - The Driver Mobile App surfaces the Admin OTP at the top of the screen with a one-tap fill button.
> - When Strict Mode is active, no demo code or button is exposed; drivers must enter a valid SMS OTP.

---

### 2. Platform & System Settings APIs

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/settings` | Admin (JWT) | Fetch global platform settings, current OTP verification status & demo code | *None* |
| `PATCH` | `/api/v1/admin/settings/driver-auth` | Admin (JWT) | Toggle Driver OTP verification (Strict vs Bypass Mode) & configure custom demo OTP | `{"otpVerificationEnabled": false, "demoOtp": "123456"}` |

---

### 3. Driver KYC & Compliance APIs

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `GET` | `/api/v1/drivers/me` | Driver (JWT) | Fetch logged-in driver's profile, KYC status, and document dossier | *None* |
| `POST` | `/api/v1/drivers/documents/upload` | Driver (JWT) | Upload compliance document (License, Aadhaar, PAN) with presigned storage | `FormData: { file, document_type: "license" }` |
| `GET` | `/api/v1/admin/drivers/kyc/queue` | Admin (JWT) | Paginated list of drivers awaiting KYC verification | Query: `?page=1&limit=20` |
| `GET` | `/api/v1/admin/drivers/kyc/:id` | Admin (JWT) | View complete driver dossier with presigned document URLs | *None* |
| `POST` | `/api/v1/admin/drivers/kyc/:id/approve` | Admin (JWT) | Approve driver KYC dossier (activates driver fleet status) | *None* |
| `POST` | `/api/v1/admin/drivers/kyc/:id/reject` | Admin (JWT) | Reject KYC submission with explanation reasons | `{"reason": "Blurry Aadhaar image", "rejected_fields": ["aadhaar"]}` |

---

### 4. B2B Corporate Companies & Revenue Splits

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `GET` | `/api/v1/companies` | Admin / Partner | List registered B2B partner companies | *None* |
| `POST` | `/api/v1/companies` | Admin (JWT) | Onboard new B2B corporate company account | `{"name": "Apex Logistics", "email": "corp@apex.com", "phone": "9876543210"}` |
| `PATCH` | `/api/v1/companies/:id/split` | Admin (JWT) | Update revenue split ratio (`driver_share_percent` vs `company_share_percent`) | `{"driver_share_percent": 75.0, "company_share_percent": 25.0}` |

---

### 5. Transport Orders & Dispatch Lifecycle

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `POST` | `/api/v1/orders` | Admin / Partner | Create new transport service order | `{"company_id": 1, "pickup_address": "Dock 4, Port", "dropoff_address": "Hub 2", "vehicle_type": "truck"}` |
| `GET` | `/api/v1/orders` | Admin / Partner | List orders with status filters (`pending`, `assigned`, `in_progress`, `completed`) | Query: `?status=pending` |
| `GET` | `/api/v1/orders/:id` | Admin / Partner | Get detailed order summary with route estimates | *None* |
| `PATCH` | `/api/v1/orders/:id/assign` | Admin (JWT) | Assign verified driver to order and generate trip | `{"driver_id": 4}` |
| `POST` | `/api/v1/orders/:id/cancel` | Admin / Partner | Cancel pending order | `{"reason": "Schedule rescheduled"}` |

---

### 6. Trips Execution & Verification APIs

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `GET` | `/api/v1/trips/active` | Driver (JWT) | Get driver's active assigned trip | *None* |
| `POST` | `/api/v1/trips/:id/selfie` | Driver (JWT) | Upload mandatory pre-trip verification selfie | `FormData: { selfie: File }` |
| `POST` | `/api/v1/trips/:id/start` | Driver (JWT) | Initiate trip execution (validates pre-trip selfie) | *None* |
| `POST` | `/api/v1/trips/:id/complete` | Driver (JWT) | Complete trip using 6-digit closing OTP received from client | `{"closing_otp": "654321"}` |
| `POST` | `/api/v1/trips/:id/expenses` | Driver (JWT) | Log trip expense (toll, fuel, parking) | `{"expense_type": "toll", "amount": 150.0, "receipt_url": "..."}` |

---

### 7. Invoices & Two-Person Verification Sign-Off

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `GET` | `/api/v1/invoices` | Admin / Partner | List monthly corporate billing statements | Query: `?company_id=1&status=verified` |
| `GET` | `/api/v1/invoices/:id` | Admin / Partner | View itemized invoice line items | *None* |
| `POST` | `/api/v1/invoices/:id/verify` | Admin (JWT) | Dual-admin sign-off (Admin 1 or Admin 2 verified signature) | `{"verification_note": "Audited trip tolls and fuel surcharge"}` |

---

### 8. Driver Digital Wallet & Payout Settlement

| Method | Endpoint | Auth | Description | Request Body Example |
|---|---|---|---|---|
| `GET` | `/api/v1/wallet/balance` | Driver (JWT) | View real-time digital wallet balance | *None* |
| `GET` | `/api/v1/wallet/transactions` | Driver (JWT) | Detailed ledger history of trip credits and payouts | Query: `?page=1&limit=25` |

---

## 👥 Demo Accounts & Credentials

Initial seed accounts are available for evaluation:

| Role | Email / Phone | Password | Portal Access | Notes |
|---|---|---|---|---|
| **Fleet Admin 1** | `admin1@hired.com` | `password123` | [Admin Portal](http://localhost:5173) | Primary Operational Admin & Invoice Verifier 1 |
| **Fleet Admin 2** | `admin2@hired.com` | `password123` | [Admin Portal](http://localhost:5173) | Financial Controller & Invoice Verifier 2 |
| **B2B Partner 1** | `partner@apexlogistics.com` | `password123` | [B2B Portal](http://localhost:5174) | Apex Logistics Enterprise Client |
| **B2B Partner 2** | `partner@starimports.com` | `password123` | [B2B Portal](http://localhost:5174) | Star Imports Enterprise Client |
| **Fleet Driver 1** | Phone: `9888877777` | `Password@123` | [Driver Mobile App](http://localhost:8081) | Verified Fleet Driver Account |

---

## 🧪 Testing & Verification

Run automated test suites across the entire repository:

```bash
# 1. Backend Unit, Integration & Controller Tests
cd backend
npm test

# 2. Admin Portal TypeScript & Bundle Verification
cd ../admin-portal
npm run build

# 3. B2B Portal Automated Tests & Bundle Build
cd ../b2b-portal
npm test
npm run build

# 4. Driver App TypeScript Verification
cd ../driver-app
npx tsc --noEmit
```

---

## 📄 License & Team

Developed by **BuildMatrix** for the 2026 HireD Transportation Management System Buildathon.
Licensed under the [MIT License](LICENSE).
