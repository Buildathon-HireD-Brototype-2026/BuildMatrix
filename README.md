# 🚚 HireD — Enterprise Transportation Management System (TMS)

HireD is an enterprise-grade Transportation Management System (TMS) designed to digitize and automate end-to-end commercial logistics workflows, transport order dispatch, driver compliance and KYC onboarding, trip execution, digital wallet payouts, and corporate billing.

---

## 📑 Table of Contents

- [01. Project Overview](#01-project-overview)
- [02. Features & Ecosystem](#02-features--ecosystem)
- [03. System Architecture](#03-system-architecture)
- [04. Technology Stack](#04-technology-stack)
- [05. Repository Structure](#05-repository-structure)
- [06. Prerequisites](#06-prerequisites)
- [07. Quick Start: Local Setup](#07-quick-start-local-setup)
- [08. Environment & Secrets](#08-environment--secrets)
- [09. Hosted Environments & Ports](#09-hosted-environments--ports)
- [10. Database & Seed Data](#10-database--seed-data)
- [11. API Conventions](#11-api-conventions)
- [12. Testing & Verification](#12-testing--verification)
- [13. Demo Accounts & Development Credentials](#13-demo-accounts--development-credentials)
- [14. Detailed Documentation & Contribution](#14-detailed-documentation--contribution)

---

## 01. Project Overview

Modern logistics networks frequently suffer from fragmented communication between enterprise shippers, fleet dispatchers, and individual drivers. HireD provides a unified digital operational backbone that replaces manual paperwork, disjointed spreadsheets, and insecure messaging channels with a single connected platform:

1. **HireD Backend API**: A NestJS modular monolith powering RESTful services, role-based access control (RBAC), database transactions, automated wallet credits, and audit logging.
2. **Admin Portal**: An operations command center for fleet dispatchers and administrators to inspect driver KYC compliance, accept and assign orders, monitor active trips, and sign off on invoices.
3. **B2B Company Portal**: A corporate partner portal enabling enterprise clients to book transport orders with real-time address validation, track active dispatches, view trip completion OTPs, and download itemized monthly statements.
4. **Driver App**: A cross-platform mobile application (Android, iOS, Web) enabling commercial drivers to submit KYC documents, review assigned dispatches, verify pre-trip identity selfies, enter client completion OTPs, and track wallet balances.

---

## 02. Features & Ecosystem

### Core Order-to-Trip Lifecycle

```text
[Corporate Partner]         [Admin Dispatcher]           [Fleet Driver]           [Client Receiver]
        │                            │                          │                         │
 1. Submits Order                    │                          │                         │
 (Pickup, Drop, Cargo)               │                          │                         │
        │                            │                          │                         │
        ▼                            │                          │                         │
 [Order Intake] ───────────────────► │                          │                         │
                               2. Reviews & Assigns             │                         │
                               (Freezes Company Snapshot)       │                         │
                                     │                          │                         │
                                     ▼                          │                         │
                              [Trip Generated] ───────────────► │                         │
                                                         3. Accepts Trip                  │
                                                         & Takes Start Selfie             │
                                                                │                         │
                                                                ▼                         │
                                                         [In Transit]                     │
                                                                │                         │
                                                                ▼                         │
                                                         4. Arrives at Destination        │
                                                         Requests Completion OTP ───────► │
                                                                │                   5. Hands over OTP
                                                                ◄─────────────────────────┘
                                                         6. Submits OTP
                                                         & Closure Selfie
                                                                │
                                                                ▼
                                                        [Trip Completed]
                                                                │
                                                ┌───────────────┴───────────────┐
                                                ▼                               ▼
                                    Driver Wallet Credited           Invoice Audit Recorded
                                    (Driver Share: e.g. 30%)         (Corporate Fare: e.g. 100%)
```

- **Immutable Company Snapshots & Split Rights**: At trip creation, company credentials and revenue shares (e.g. 30% driver / 70% company) are snapshotted in JSONB to ensure historical reporting remains tamper-proof.
- **Driver Payout Isolation**: The Driver App displays only the driver's payout share, keeping corporate pricing and partner margins strictly confidential.
- **Dual-Admin Verification**: Monthly corporate invoices require independent sign-off from two distinct administrators before final settlement.
- **Multi-Step Driver KYC**: Drivers progress through personal info, driving license, Aadhaar, PAN, and nominee verification with real-time postal pincode resolution.
- **Dynamic OTP Bypass**: Admins can toggle between strict live SMS verification and test bypass mode with a configurable demo OTP.

---

## 03. System Architecture

```text
                             ┌──────────────────────────────────────────────┐
                             │          PostgreSQL 14+ (Neon / Local)       │
                             │          + Built-in In-Memory Fallback       │
                             └──────────────────────▲───────────────────────┘
                                                    │
                                                    │ (SQL Pool / Migrations 001-016)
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
     │  React 19 + Vite + Tailwind│    │  React 19 + Vite + Tokens  │    │ React Native (Expo 57)    │
     │  Fleet & Compliance Mgmt  │     │   Enterprise Client Orders│     │  Trips, Selfies & Wallet  │
     │  Port: 5173               │     │   Port: 5174              │     │  Port: 8081 / Web / Native│
     └───────────────────────────┘     └───────────────────────────┘     └───────────────────────────┘
```

---

## 04. Technology Stack

| Component | Layer | Primary Technologies | Key Libraries |
|---|---|---|---|
| **Backend** | API & Business Logic | NestJS 10, TypeScript 5.3+, Node.js 20+ | `@nestjs/jwt`, `passport`, `class-validator`, `argon2`, `pg` |
| **Database** | Persistence | PostgreSQL 14+ (Local or Neon Serverless) | Custom migration runner (001–016 SQL scripts), built-in in-memory fallback |
| **Admin Portal** | Web Frontend | React 19, Vite 8, TypeScript | `@tailwindcss/vite`, `react-router-dom` v7, `lucide-react`, `zod` |
| **B2B Portal** | Web Frontend | React 19, Vite 8, TypeScript | CSS Design Tokens, `react-router-dom` v7, `axios`, `lucide-react`, `zod` |
| **Driver App** | Mobile / Web | React Native 0.86, Expo SDK 57 | `expo-router`, `zustand`, `react-hook-form`, `expo-camera`, `expo-notifications` |
| **Storage & Media**| Object Storage | Cloudflare R2 / AWS S3 API | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` |
| **Secrets Mgmt** | Centralized Vault | Infisical CLI / SDK | `.infisical.json`, runtime injection mode |

---

## 05. Repository Structure

```text
BuildMatrix/
├── backend/                       # NestJS Modular Monolith API
│   ├── src/                       # Application source code
│   │   ├── config/                # App, DB, JWT & mailer configs
│   │   ├── modules/               # Domain feature modules (auth, companies, drivers, orders, trips, wallet...)
│   │   └── shared/                # DB pool, migrations (001-016), seeders, guards, interceptors
│   ├── package.json
│   └── README.md                  # Detailed backend documentation
│
├── admin-portal/                  # Fleet & Compliance Management Portal
│   ├── src/                       # React 19 SPA source (features: auth, drivers, orders, trips, settings)
│   ├── public/
│   ├── package.json
│   └── README.md                  # Detailed Admin Portal documentation
│
├── b2b-portal/                    # Corporate Client Booking Portal
│   ├── src/                       # React 19 SPA source (features: dashboard, orders, trips, billing, profile)
│   ├── tests/                     # Playwright & smoke tests
│   ├── package.json
│   └── README.md                  # Detailed B2B Portal documentation
│
├── driver-app/                    # Driver Mobile Application
│   ├── app/                       # Expo Router tab layout and screens
│   ├── src/                       # Screens (KYC, trips, wallet), store (Zustand), services
│   ├── package.json
│   └── README.md                  # Detailed Driver App documentation
│
├── docs/                          # Architecture guidelines, API blueprints & PRDs
├── .infisical.json                # Infisical project mapping configuration
└── README.md                      # Root onboarding entry point (this file)
```

---

## 06. Prerequisites

Ensure your development environment meets the following specifications:

- **Node.js**: `v20.x` LTS or `v22.x` (v18.x+ supported). Verify via `node -v`.
- **npm**: `v9.x` or `v10.x`. Verify via `npm -v`.
- **Git**: Installed and configured. Verify via `git --version`.
- **PostgreSQL**: `v14.x` or higher running locally on port `5432` OR a hosted Neon PostgreSQL connection string.  
  *(Note: The backend includes an automated in-memory SQL fallback that safely activates if no local PostgreSQL server is reachable).*
- **Infisical CLI** *(Optional)*: Required only if choosing Infisical mode instead of local `.env` files. Installation guide: [https://infisical.com/docs/cli/overview](https://infisical.com/docs/cli/overview).

---

## 07. Quick Start: Local Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/Buildathon-HireD-Brototype-2026/BuildMatrix.git
cd BuildMatrix
```

### Step 2: Install Dependencies

Install dependencies for all workspaces:

```bash
# Backend
cd backend && npm install

# Admin Portal
cd ../admin-portal && npm install

# B2B Portal
cd ../b2b-portal && npm install

# Driver Mobile App
cd ../driver-app && npm install
cd ..
```

---

### Step 3: Choose Configuration Mode

#### Option A: Local `.env` Mode (Recommended for Local Dev)

Copy each example file to `.env`:

```bash
# Backend
cp backend/.env.example backend/.env

# Admin Portal
cp admin-portal/.env.example admin-portal/.env

# B2B Portal
cp b2b-portal/.env.example b2b-portal/.env

# Driver App
cp driver-app/.env.example driver-app/.env
```

Review `backend/.env` to confirm your `DATABASE_URL` (default: `postgresql://postgres:postgres@localhost:5432/hired_db`).

#### Option B: Centralized Secrets via Infisical

##### 1. Install the Infisical CLI

Install the Infisical CLI for your operating system:

- **Windows (winget)**:
  ```powershell
  winget install Infisical.CLI
  ```
- **Windows (Scoop)**:
  ```powershell
  scoop bucket add infisical https://github.com/Infisical/scoop-infisical.git
  scoop install infisical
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

##### 2. Authenticate with Infisical

Log in once to link your local CLI session:

```bash
infisical login
```

##### 3. Run Applications with Direct Runtime Secrets

Run each application directly with secrets injected into process memory at runtime (no local `.env` files needed):

```bash
# Terminal 1 — Backend (Port 5000)
cd backend && npm run dev:infisical

# Terminal 2 — Admin Control Portal (Port 5173)
cd admin-portal && npm run dev:infisical

# Terminal 3 — B2B Corporate Portal (Port 5174)
cd b2b-portal && npm run dev:infisical

# Terminal 4 — Driver App in Web Mode (Port 8081)
cd driver-app && npm run web:infisical
```

---

### Step 4: Run Database Migrations & Seed Data

In the `backend` directory, apply the 16 SQL migrations and seed demo data:

```bash
cd backend

# Run schema migrations (001 - 016)
npm run db:migrate

# Seed demo users, companies, vehicles, and active drivers
npm run db:seed

cd ..
```

---

### Step 5: Start All Applications

Open separate terminal windows for each service:

```bash
# Terminal 1 — Backend API Server (Port 5000)
cd backend
npm run start:dev

# Terminal 2 — Admin Control Portal (Port 5173)
cd admin-portal
npm run dev

# Terminal 3 — B2B Corporate Portal (Port 5174)
cd b2b-portal
npm run dev

# Terminal 4 — Driver App in Web Mode (Port 8081)
cd driver-app
npm run web
```

---

### Step 6: Verify the Setup

1. **Backend Health Check**: Open [http://localhost:5000/api/v1/health](http://localhost:5000/api/v1/health) (Expected: `{"success": true, "data": {"status": "ok"}}`).
2. **Interactive Swagger Docs**: Open [http://localhost:5000/api/docs](http://localhost:5000/api/docs).
3. **Admin Portal**: Open [http://localhost:5173](http://localhost:5173) and log in with admin demo credentials.
4. **B2B Portal**: Open [http://localhost:5174](http://localhost:5174) and log in with partner demo credentials.
5. **Driver App**: Open [http://localhost:8081](http://localhost:8081) in your browser or scan the QR code with Expo Go on a mobile device.

---

## 08. Environment & Secrets

### Summary of Environment Variables

| Service | File | Key Variables | Description |
|---|---|---|---|
| **Backend** | `backend/.env` | `PORT=5000`<br>`DATABASE_URL`<br>`JWT_ACCESS_SECRET`<br>`JWT_REFRESH_SECRET`<br>`GOOGLE_MAPS_API_KEY` | Server port, DB connection pool, token signing secrets, Google Maps autocomplete proxy |
| **Admin Portal** | `admin-portal/.env` | `VITE_API_BASE_URL=http://localhost:5000/api/v1`<br>`VITE_APP_ENV=development` | Backend API URL and environment mode |
| **B2B Portal** | `b2b-portal/.env` | `VITE_API_BASE_URL=http://localhost:5000/api/v1`<br>`VITE_APP_ENV=development` | Backend API URL and environment mode |
| **Driver App** | `driver-app/.env` | `EXPO_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1`<br>`EXPO_PUBLIC_APP_ENV=development` | Backend API URL for mobile runtime |

> [!TIP]
> **Mobile Device Networking**: When running the Driver App on a physical mobile device via Expo Go, replace `localhost` in `driver-app/.env` with your computer's local Wi-Fi IP address (e.g., `http://<YOUR_LOCAL_IP>:5000/api/v1`).

---

## 09. Hosted Environments & Ports

| Application | Environment | Port | Access URL | Notes |
|---|---|---|---|---|
| **Backend REST API** | Local | `5000` | `http://localhost:5000` | Base endpoint: `/api/v1` |
| **Interactive Swagger Docs** | Local | `5000` | `http://localhost:5000/api/docs` | OpenAPI 3.0 Explorer |
| **Admin Control Portal** | Local | `5173` | `http://localhost:5173` | Fleet dispatch, KYC inspection, settings |
| **B2B Corporate Portal** | Local | `5174` | `http://localhost:5174` | Transport orders, live tracking, billing |
| **Driver Mobile App (Web)** | Local | `8081` | `http://localhost:8081` | Driver dashboard, trips, wallet |

---

## 10. Database & Seed Data

### Migrations Architecture

Database migrations are tracked in [`backend/src/shared/database/migrations`](backend/src/shared/database/migrations) and run sequentially via `npm run db:migrate`.

| Script | Purpose |
|---|---|
| `001_initial_schema.sql` | Baseline tables (`users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll`) |
| `002_driver_documents_upload_metadata.sql` | Document upload metadata & storage tracking |
| `003_be004_financial_schema.sql` | Financial ledger and settlement transaction definitions |
| `004_auth_strict_uniqueness_validation.sql` | Strict phone and email uniqueness constraints |
| `004_review_feedback_schema_enhancements.sql` | Trip selfie verification, rejection notes, driver calendar |
| `005_company_documents.sql` | B2B enterprise document storage |
| `006_company_documents_constraints.sql` | Company document uniqueness constraints |
| `007_driver_kyc_onboarding_schema.sql` | Multi-step driver KYC dossier tracking |
| `008_postal_pincode_cache.sql` | Postal pincode lookup cache table |
| `009_company_lifecycle_status.sql` | Company onboarding status (`under_review`, `active`, `suspended`) |
| `010_system_settings.sql` | Dynamic driver signup OTP bypass toggle & demo OTP code |
| `011_driver_nominee_phone.sql` | Nominee contact fields on driver profiles |
| `012_driver_push_token.sql` | Expo push notification device token registry |
| `013_orders_company_enhancements.sql` | Company order scheduling, delivery notes, and cancellation tracking |
| `014_trip_driver_snapshot.sql` | Immutable driver credential snapshot at assignment |
| `015_public_reference_codes.sql` | Public alphanumeric identifiers (`ORD-`, `TRP-`) |
| `016_trip_company_snapshot_and_shares.sql` | Immutable company snapshot, revenue split rights & auto-payout |

### Seeding Command

```bash
cd backend
npm run db:seed
```

This populates sample corporate partners (`Apex Logistics Ltd`), test administrators, active verified drivers, and wallet accounts.

---

## 11. API Conventions

All endpoints are versioned under the `/api/v1` namespace.

### Standard Success Response

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    "trip_id": 101,
    "status": "ongoing",
    "driver_share_amount": 3000.00
  }
}
```

### Standard Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data: phone number must be 10 digits"
  }
}
```

### Authentication Header

Protected endpoints require a JSON Web Token sent in the HTTP Authorization header:

```http
Authorization: Bearer <your_jwt_access_token>
```

---

## 12. Testing & Verification

Each application maintains its own dedicated test and build validation scripts:

```bash
# 1. Backend Automated Unit & Integration Tests (14 test suites / 197 tests)
cd backend && npm test

# 2. Admin Portal Production Build & Typecheck
cd ../admin-portal && npm run build

# 3. B2B Portal Production Build & Unit Tests
cd ../b2b-portal && npm run build && npm test

# 4. Driver App TypeScript Verification
cd ../driver-app && npx tsc --noEmit
```

---

## 13. Demo Accounts & Development Credentials

> [!CAUTION]
> **DEVELOPMENT ONLY**: The following credentials are provided solely for testing, demonstration, and evaluation in local development. Never use default passwords in staging or production.

| Role | Portal / App | Email / Phone | Password / OTP | Purpose |
|---|---|---|---|---|
| **Admin** | Admin Portal (`:5173`) | `admin1@hired.com` | `Password123` | Full administrative command & KYC review |
| **Admin 2** | Admin Portal (`:5173`) | `admin2@hired.com` | `Password123` | Secondary signer for dual-admin invoice signoff |
| **Corporate Partner** | B2B Portal (`:5174`) | `partner@apexlogistics.com` | `Password123` | Order creation & statement audits |
| **Fleet Driver** | Driver App (`:8081`) | `9888877777` | `Password123` | Active verified driver for trip execution |
| **Driver OTP** | Driver App (`:8081`) | *(Any valid phone)* | `123456` | Default demo OTP when bypass mode is active |

---

## 14. Detailed Documentation & Contribution

For deep-dive implementation details, refer to the focused READMEs inside each package:

- 📖 **[Backend API Server Documentation](backend/README.md)**: Architectural patterns, database configuration, complete migration reference, API endpoints catalogue, and troubleshooting.
- 📖 **[Admin Portal Documentation](admin-portal/README.md)**: Feature slices, routing guards, KYC inspection modal, settings toggle, and build steps.
- 📖 **[B2B Company Portal Documentation](b2b-portal/README.md)**: Self-service order intake, route estimates, live trip tracking, theme tokens, and Playwright tests.
- 📖 **[Driver Mobile App Documentation](driver-app/README.md)**: Expo router setup, Zustand stores, pre-trip selfie verification, mobile Wi-Fi networking, and push notifications.

### Git Contribution Workflow

1. Always branch from `dev` (`git checkout -b feature/your-feature-name`).
2. Verify all test suites pass locally before submitting changes (`npm test` in backend, builds in portals).
3. Open a Pull Request targeting the `dev` branch with a clear description of changes.
4. `main` is protected and updated strictly through reviewed pull requests.
