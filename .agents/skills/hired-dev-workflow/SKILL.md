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
*Expected output: All 14 test suites pass, 197+ tests.*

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

## 3. Database Migration & Seeding

```powershell
cd backend
cmd /c "infisical.cmd run --env=dev -- npm run db:migrate"
cmd /c "infisical.cmd run --env=dev -- npm run db:seed"
```
