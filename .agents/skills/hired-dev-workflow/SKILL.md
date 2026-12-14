---
name: hired-dev-workflow
description: >-
  Procedures, commands, and runbooks for developing, running, and verifying the HireD Transportation Management platform across the backend, driver app, admin portal, and B2B portal using Infisical.
---

# HireD Platform Development & Operations Runbook

This skill outlines the workflows and commands for running, testing, and maintaining the HireD platform monorepo.

---

## 1. Running Applications Locally with Infisical

Always run applications with Infisical to inject development secrets from the central vault.

### Backend (NestJS API on port 5000)
```powershell
cd backend
cmd /c "infisical.cmd run --env=dev -- npm run start:dev"
```
*Health check*: `curl.exe http://localhost:5000/api/v1/health`  
*Swagger docs*: `http://localhost:5000/api/docs`

### Driver App (Expo SDK 57 on port 8081)
```powershell
cd driver-app
cmd /c "infisical.cmd run --env=front -- npx expo start"
```

### Admin Portal (React / Vite on port 5173)
```powershell
cd admin-portal
cmd /c "infisical.cmd run --env=front -- npm run dev"
```

### B2B Partner Portal (React / Vite on port 5174)
```powershell
cd b2b-portal
cmd /c "infisical.cmd run --env=front -- npm run dev"
```

---

## 2. Testing & Verification Runbook

### Full Backend Test Suite
```powershell
cd backend
npm test
```
*Expected output: All 22 test suites pass, 350+ tests.*

### Single Suite Test Execution
- Trips Service: `cd backend; npx jest src/modules/trips/service/trips.service.spec.ts`
- Company / Order / Trip Lifecycle: `cd backend; npx jest src/modules/trips/service/company-order-trip-lifecycle.spec.ts`

### Driver App Typecheck
```powershell
cd driver-app
npx tsc --noEmit
```

### Web Portal Builds
```powershell
cd admin-portal; npm run build
cd b2b-portal; npm run build
```

---

## 3. Database Startup Auto-Migration

Running the backend with `npm run dev:infisical` automatically runs all pending schema migrations on startup (`await runMigration()` in `src/main.ts`).
Seeding (`npm run db:seed`) is **not needed** because the database already contains all required initial data.

Manual utilities (only if initializing an empty database from scratch):
```powershell
cd backend
npm run db:migrate
npm run db:seed
```
