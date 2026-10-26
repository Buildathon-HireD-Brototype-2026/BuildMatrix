# HireD Project Guidelines & Architecture Rules

This repository is a monorepo for the **HireD Transportation Management System**.

## 1. Project Structure

- `backend/`: NestJS Modular Monolith API (PostgreSQL with `pg` pool, JWT auth, Swagger documentation).
- `driver-app/`: React Native mobile application built on Expo SDK 57 and Expo Router.
- `admin-portal/`: React 19 + TypeScript + Vite web dashboard for platform administrators.
- `b2b-portal/`: React 19 + TypeScript + Vite web portal for enterprise B2B partner companies.

---

## 2. Secrets & Environment Management (Infisical)

- **Always inject secrets via Infisical**: Never hardcode credentials, secrets, or API keys.
- **Windows CLI Command**: On Windows PowerShell, invoke `cmd /c "infisical.cmd run ..."` or `infisical.cmd` directly to ensure the Windows batch wrapper resolves properly.
- **Environments**:
  - `backend`: `--env=dev` (e.g., `cmd /c "infisical.cmd run --env=dev -- npm run start:dev"`)
  - `driver-app`: `--env=front` (e.g., `cmd /c "infisical.cmd run --env=front -- npx expo start"`)
  - `admin-portal`: `--env=front`
  - `b2b-portal`: `--env=front`

---

## 3. Backend Architecture Rules

1. **Modular Monolith**: Modules reside in `backend/src/modules/<feature>/` containing `controller/`, `service/`, `repository/`, `model/`, and `validation/`.
2. **Repository Pattern**: All database interactions must use parameterized SQL queries through repositories. Never write raw inline queries in controllers.
3. **Role-Based Guards**:
   - `@UseGuards(JwtAuthGuard, RolesGuard)`
   - Roles: `'admin'`, `'manager'`, `'partner'`, `'driver'`.
4. **Ownership Verification**:
   - Drivers may only query their own assigned trips (`DRV-202`).
   - B2B Partners may only query orders and trips belonging to their `company_id`.

---

## 4. Quality & Zero-Regression Standard

Before completing any feature, bug fix, or refactor:
1. Run backend tests: `cd backend; npm test` (all suites must pass 100%).
2. Verify production builds:
   - `backend`: `npm run build`
   - `admin-portal`: `npm run build`
   - `b2b-portal`: `npm run build`
   - `driver-app`: `npx tsc --noEmit`
