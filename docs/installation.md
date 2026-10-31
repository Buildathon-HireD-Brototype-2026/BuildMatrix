# 🛠️ HireD Installation & Setup Guide

This guide walks through setting up, configuring, and running the entire HireD Transportation Management System (TMS) monorepo from scratch in local development.

---

## 📑 Table of Contents

- [1. Prerequisites](#1-prerequisites)
- [2. Clone Repository & Install Dependencies](#2-clone-repository--install-dependencies)
- [3. Configuration Modes (.env vs Infisical)](#3-configuration-modes-env-vs-infisical)
- [4. Database Migrations & Initial Seeding](#4-database-migrations--initial-seeding)
- [5. Running the Application Ecosystem](#5-running-the-application-ecosystem)
- [6. Verification & Health Checks](#6-verification--health-checks)
- [7. Development Demo Accounts & Credentials](#7-development-demo-accounts--credentials)
- [8. Troubleshooting Common Setup Issues](#8-troubleshooting-common-setup-issues)
- [9. Related Documentation](#9-related-documentation)

---

## 1. Prerequisites

Before setting up HireD, verify that the following dependencies are installed and available on your system path:

- **Node.js**: `v20.x` LTS or `v22.x` (minimum `v18.x+` supported). Verify via:
  ```bash
  node -v
  ```
- **npm**: `v9.x` or `v10.x` (bundled with Node.js). Verify via:
  ```bash
  npm -v
  ```
- **Git**: `v2.40+` installed and configured. Verify via:
  ```bash
  git --version
  ```
- **PostgreSQL**: `v14.x` or higher running locally on port `5432` OR a hosted [Neon PostgreSQL](https://neon.tech) connection string.
  > [!NOTE]
  > **Built-in Fallback**: The backend includes an automated in-memory database fallback that seamlessly takes over if no local PostgreSQL server is reachable, ensuring instant zero-config evaluation.
- **Infisical CLI** *(Optional)*: Required only if using centralized secrets mode instead of local `.env` files.

---

## 2. Clone Repository & Install Dependencies

### Step 1: Clone the Monorepo

```bash
git clone https://github.com/Buildathon-HireD-Brototype-2026/BuildMatrix.git
cd BuildMatrix
```

### Step 2: Install Package Dependencies

Install dependencies for all 4 project workspaces:

```bash
# 1. Backend API Server
cd backend && npm install

# 2. Admin Web Portal
cd ../admin-portal && npm install

# 3. B2B Corporate Partner Portal
cd ../b2b-portal && npm install

# 4. Driver Mobile Application
cd ../driver-app && npm install

# Return to repository root
cd ..
```

---

## 3. Configuration Modes (.env vs Infisical)

You can configure the applications using either local `.env` files or centralized Infisical secret management.

### Option A: Local `.env` Mode (Recommended for Quick Local Development)

Copy the `.env.example` file in each package to `.env`:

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

Review `backend/.env` to confirm your database connection string:
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/BuildMatrix_hired_db
```

### Option B: Centralized Secrets via Infisical

If your team uses Infisical:

1. **Install Infisical CLI**:
   - **Windows (winget)**: `winget install Infisical.CLI`
   - **macOS (Homebrew)**: `brew install infisical/get-cli/infisical`
   - **Linux**: `curl -1sLf 'https://dl.cloudsmith.io/public/infisical/infisical-cli/setup.deb.sh' | sudo -E bash && sudo apt-get install -y infisical`
   - **npm Global**: `npm install -g @infisical/cli`

2. **Authenticate with Infisical**:
   ```bash
   infisical login
   ```

3. **Workspace Mapping**: The repository root, `backend/`, and `driver-app/` include `.infisical.json` mapped to Workspace ID `b289696d-a97c-4a5a-8a52-f9f41ab4929c`.

---

## 4. Database Schema & Startup Auto-Migration

> [!NOTE]
> **Auto-Migration on Boot — No Manual Seeding Required**:
> You do **not** need to manually execute migrations or seed data. Starting the backend via:
> ```bash
> cd backend
> npm run dev:infisical
> ```
> automatically executes all pending database migrations on startup (`await runMigration()` in `src/main.ts`).
> Database seeding (`npm run db:seed`) is **not needed** because the database already contains all required initial data.

<details>
<summary>Manual Utilities (Optional / Clean DB Setup Only)</summary>

If you are initializing a brand-new, completely empty database from scratch:

```bash
cd backend

# Execute all schema migrations manually
npm run db:migrate

# Seed demo development data (only if starting with empty DB)
npm run db:seed

cd ..
```
</details>

---

## 5. Running the Application Ecosystem

Launch each application in a separate terminal window:

### Terminal 1: Backend API Server (`Port 5000`)

```bash
cd backend
npm run start:dev
# Or with Infisical: npm run dev:infisical
```
- **Base Endpoint**: `http://localhost:5000/api/v1`
- **Interactive Swagger Docs**: `http://localhost:5000/api/docs`

### Terminal 2: Admin Control Web Portal (`Port 5173`)

```bash
cd admin-portal
npm run dev
# Or with Infisical: npm run dev:infisical
```
- **Access URL**: `http://localhost:5173`

### Terminal 3: B2B Corporate Partner Portal (`Port 5174`)

```bash
cd b2b-portal
npm run dev
# Or with Infisical: npm run dev:infisical
```
- **Access URL**: `http://localhost:5174`

### Terminal 4: Driver Mobile Application (`Port 8081`)

```bash
cd driver-app
# To run in Web Browser:
npm run web
# Or with Infisical: npm run web:infisical

# To start Metro bundler for Expo Go on Android/iOS:
npm run start
```
- **Web App URL**: `http://localhost:8081`
- **Mobile Device**: Scan the Metro QR code with Expo Go (Android) or the Camera app (iOS).

---

## 6. Verification & Health Checks

Verify your setup by checking these core endpoints:

1. **Backend Health Check**:
   Navigate to [http://localhost:5000/api/v1/health](http://localhost:5000/api/v1/health) in your browser. Expected response:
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
2. **Interactive Swagger Explorer**:
   Navigate to [http://localhost:5000/api/docs](http://localhost:5000/api/docs) to explore and test all endpoints.
3. **Admin Portal**:
   Open [http://localhost:5173](http://localhost:5173) and sign in using Admin demo credentials.
4. **B2B Partner Portal**:
   Open [http://localhost:5174](http://localhost:5174) and sign in using Partner demo credentials.
5. **Driver Mobile App**:
   Open [http://localhost:8081](http://localhost:8081) in your browser or scan the QR code using Expo Go on your mobile phone.

---

## 7. Development Demo Accounts & Credentials

> [!CAUTION]
> **DEVELOPMENT USE ONLY**: These accounts are seeded by `npm run db:seed` for local testing and evaluation. Never use these credentials in production environments.

| Role | Portal / Application | Username / Identifier | Password | Purpose |
|---|---|---|---|---|
| **Admin 1** | Admin Portal (`:5173`) | `admin1@hired.com` | `Password123` | Full dispatch, driver KYC approval, and settings configuration |
| **Admin 2 (Verifier)** | Admin Portal (`:5173`) | `admin2@hired.com` | `Password123` | Distinct second administrator for two-person invoice verification |
| **B2B Corporate Partner** | B2B Portal (`:5174`) | `partner@apexlogistics.com` | `Password123` | Order creation, live tracking, closing OTP retrieval, and statements |
| **Fleet Driver** | Driver App (`:8081`) | Phone: `9888877777`<br>(Email: `driver1@hired.com`) | `Password123` | Active verified driver for trip execution, selfies, and wallet payouts |
| **Driver OTP Bypass** | Driver App (`:8081`) | *(Any valid phone number)* | `123456` | Default demo OTP when bypass mode is active |

---

## 8. Troubleshooting Common Setup Issues

### 1. Port Collision (`EADDRINUSE`)
- **Port 5000 (Backend)**:
  - Windows PowerShell: `Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process -Force`
  - Linux/macOS: `lsof -ti:5000 | xargs kill -9`
- **Port 5173 / 5174 (Web Portals)**:
  Vite will automatically offer an alternative port (e.g. `5175`). You can enforce a port using `npx vite --port <port>`.

### 2. Physical Mobile Phone Cannot Connect to Backend
When testing the Driver App on a physical mobile device via Expo Go:
- Ensure your phone and PC are connected to the **same Wi-Fi network**.
- Replace `localhost` in `driver-app/.env` with your computer's local LAN IP:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LOCAL_IP>:5000/api/v1
  ```
- Verify Windows Firewall is not blocking inbound connections on port 5000.

### 3. PostgreSQL Authentication Failure
If your local PostgreSQL credentials differ from the default:
- Update `DATABASE_URL` in `backend/.env`.
- Alternatively, do not change anything: the backend automatically detects unavailable local databases and activates its built-in in-memory fallback database for smooth zero-configuration development.

---

## 9. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: High-level overview and ecosystem architecture.
- 📖 **[Backend API Server Documentation](../backend/README.md)**: Architecture, migrations, and module details.
- 📖 **[Admin Portal Documentation](../admin-portal/README.md)**: Web interface for dispatch and compliance.
- 📖 **[B2B Company Portal Documentation](../b2b-portal/README.md)**: Web interface for corporate client orders.
- 📖 **[Driver App Documentation](../driver-app/README.md)**: Cross-platform mobile application.
- 📖 **[Database Documentation](database.md)**: Complete database schema and migration reference.
