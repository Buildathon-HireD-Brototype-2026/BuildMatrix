# HireD Naming Conventions

This document defines the naming standards across backend services, database schema, frontend codebases, and API endpoints for the HireD project.

---

## 🔗 Documentation Links

- [Root Project README](../README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/README.md))
- [Backend NestJS API README](../backend/README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/README.md))
- [Database Documentation (Collection & Table Purposes)](database.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/database.md))
- [Architecture & System Design Document](architecture.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/architecture.md))
- [Entity-Relationship (ER) Diagram](er-diagram.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/er-diagram.md))

---

## 1. Summary Matrix

| Domain | Style | Example |
|---|---|---|
| Project Folders | `kebab-case` | `admin-portal/`, `b2b-portal/`, `driver-app/` |
| JS / TS Variables & Properties | `camelCase` | `tripAmount`, `driverSharePercent` |
| JS / TS Functions & Methods | `camelCase` | `calculateDriverShare()`, `closeTrip()` |
| JS / TS Classes & Interfaces | `PascalCase` | `TripController`, `OrderRepository` |
| Database Tables | `snake_case` (plural) | `companies`, `wallet_transactions` |
| Database Columns | `snake_case` | `company_id`, `driver_share_percent` |
| Primary Keys | `id` | `id` (INTEGER / SERIAL) |
| Foreign Keys | `<entity>_id` | `company_id`, `driver_id`, `trip_id` |
| API Endpoints | `kebab-case` | `/api/v1/driver-documents`, `/api/v1/monthly-statements` |
| React Components | `PascalCase` | `OrdersInbox.tsx`, `TripDetailModal.tsx` |
| Environment Variables | `UPPER_SNAKE_CASE` | `DATABASE_URL`, `JWT_SECRET` |

---

## 2. API Endpoint Standards

All REST API endpoints use plural nouns in `kebab-case` and version prefixes (`/api/v1/`):
- `GET    /api/v1/orders` - List orders
- `POST   /api/v1/orders` - Create order
- `POST   /api/v1/orders/:id/accept` - Accept order & create trip
- `POST   /api/v1/orders/:id/reject` - Reject order with reason
- `POST   /api/v1/trips/:id/close` - Close trip via OTP verification
- `POST   /api/v1/invoices/:id/verify` - Perform admin invoice verification step

---

## 3. Database Schema Rules

- All table names are lowercase plural nouns using `snake_case`.
- Foreign key columns match the singular parent entity name appended with `_id` (e.g. `driver_id`).
- Timestamps are named `created_at` and `updated_at`.
- Status columns use lowercase text strings (e.g. `active`, `pending`, `ongoing`, `completed`).
