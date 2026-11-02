# 🔧 HireD Developer Troubleshooting Guide

This guide provides rapid diagnostics and tested resolutions for common setup, database, networking, and execution issues encountered while working on the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Database Connection & Migrations](#1-database-connection--migrations)
- [2. Port Conflicts & Server Startup](#2-port-conflicts--server-startup)
- [3. Mobile Networking & Expo Go Connectivity](#3-mobile-networking--expo-go-connectivity)
- [4. Dual-Admin Invoicing Verification Issues](#4-dual-admin-invoicing-verification-issues)
- [5. Infisical Secrets & Environment Variables](#5-infisical-secrets--environment-variables)
- [6. TypeScript Compilation & Tooling](#6-typescript-compilation--tooling)
- [7. Related Documentation](#7-related-documentation)

---

## 1. Database Connection & Migrations

### Symptom: `ECONNREFUSED 127.0.0.1:5432` on backend startup
- **Explanation**: No local PostgreSQL instance is running on port `5432`.
- **Automatic Fallback**: The HireD backend includes a built-in automated in-memory SQL fallback that safely activates if no local PostgreSQL server is reachable.
- **Resolution (if using dedicated PostgreSQL)**:
  1. Verify your local PostgreSQL service is running:
     ```powershell
     # Windows PowerShell
     Get-Service postgresql*
     ```
  2. Verify your `DATABASE_URL` in `backend/.env`:
     ```env
     DATABASE_URL=postgresql://postgres:postgres@localhost:5432/BuildMatrix_hired_db
     ```

### Symptom: Migration fails with `relation already exists` or `table not found`
- **Resolution**: Reset and re-apply migrations cleanly:
  ```bash
  cd backend
  npm run db:migrate
  npm run db:seed
  ```

---

## 2. Port Conflicts & Server Startup

HireD reserves the following default local ports:
- **`5000`**: Backend NestJS API Server
- **`5173`**: Admin Control Web Portal
- **`5174`**: B2B Corporate Partner Web Portal
- **`8081`**: Driver Mobile Application (Expo Web)

### Finding and Terminating Conflicting Processes

#### Windows PowerShell
```powershell
# 1. Identify which PID is listening on port 5000 (or 5173, 5174, 8081)
netstat -ano | findstr :5000

# 2. Terminate the blocking process by PID
taskkill /F /PID <PID_NUMBER>
```

#### macOS / Linux
```bash
# Identify and terminate process
lsof -ti :5000 | xargs kill -9
```

---

## 3. Mobile Networking & Expo Go Connectivity

### Symptom: `Network request failed` when running Driver App on a physical phone
- **Cause**: On a physical mobile device running Expo Go, `http://localhost:5000` refers to the mobile phone itself, not your development workstation.
- **Resolution**:
  1. Determine your computer's local Wi-Fi IP address:
     - **Windows**: Run `ipconfig` (look for `IPv4 Address` under your active Wi-Fi adapter, e.g., `192.168.1.50`).
     - **macOS / Linux**: Run `ifconfig` or `ip a`.
  2. Update `driver-app/.env`:
     ```env
     EXPO_PUBLIC_API_BASE_URL=http://192.168.1.50:5000/api/v1
     ```
  3. Ensure your phone and development computer are connected to the same Wi-Fi network.

---

## 4. Dual-Admin Invoicing Verification Issues

### Symptom: `UNAUTHORIZED_SIGNATURE` or `Cannot verify own statement` (HTTP 400)
- **Cause**: HireD Phase 1 enforces a two-person verification rule for corporate statements. The administrator who created the statement draft (`created_by`) cannot also submit the second verification sign-off (`verified_by`).
- **Resolution**:
  1. Log out of the first administrator account (`admin1@hired.com`).
  2. Log in as a distinct administrator (`admin2@hired.com`).
  3. Navigate to **Invoices & Statements**, open the pending statement, and submit the verification sign-off.

---

## 5. Infisical Secrets & Environment Variables

### Symptom: `infisical: command not found` or batch wrapper issues in PowerShell
- **Explanation**: On Windows, Infisical installs as `infisical.cmd`.
- **Resolution**: Invoke Infisical via `cmd /c`:
  ```powershell
  cmd /c "infisical.cmd run --env=dev -- npm run start:dev"
  ```
- **Local Fallback**: You can always switch to standard `.env` files by copying `.env.example` in each folder to `.env`.

---

## 6. TypeScript Compilation & Tooling

### Symptom: `This is not the tsc command you are looking for` when running `npx tsc`
- **Cause**: The root or workspace `npx tsc` resolved the dummy placeholder package from npm rather than the local compiler binary.
- **Resolution**: Execute TypeScript directly using the local binary:
  ```bash
  # For driver-app
  node driver-app/node_modules/typescript/bin/tsc -p driver-app/tsconfig.json --noEmit

  # For backend
  npm --prefix backend run build
  ```

---

## 7. Related Documentation

- 📖 [Installation & Setup Guide](installation.md)
- 📖 [Environment & Secrets](environment.md)
- 📖 [Database Documentation](database.md)
- 📖 [Known Issues & Resolution](known-issues.md)
