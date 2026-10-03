# HireD

HireD is a comprehensive, enterprise-grade B2B Transportation Management System (TMS) designed to digitize and automate end-to-end B2B logistics operations, trip execution, driver payout settlements, and corporate billing workflows.

---

## Overview

HireD bridges the operational gap between enterprise clients, fleet managers, and drivers. The platform replaces fragmented, manual processes (such as WhatsApp/phone bookings and spreadsheets) with a unified digital ecosystem featuring real-time trip tracking, identity verification, automated wallet credits based on custom revenue splits, and mandatory two-person verified month-end corporate invoicing.

---

## Features

- **Order Management & Intake**: B2B partner self-service order placement and manual admin order creation (for offline/phone bookings).
- **Driver Onboarding & Identity Verification**: Verification of driver credentials (License, Aadhaar, PAN, PCC) with mandatory selfie check before trip initiation.
- **Trip Lifecycle Management**: OTP-secured trip start and closing flows with real-time status updates and trip expense logging (tolls, fuel, parking).
- **Automated Payout Engine**: Instant calculation of driver revenue shares upon trip completion with immediate wallet credit.
- **Two-Person Invoice Verification**: Dual-admin sign-off workflow (Admin 1 + Admin 2) required to approve month-end B2B financial statements before publishing.
- **Operational Analytics & Reporting**: Real-time dashboards providing insights into driver performance, payout reports, client order success rates, and billing issues.

---

## Applications

### Admin Portal
- **Role**: Operational management and financial administration interface.
- **Tech Stack**: React, Vite, TypeScript, TailwindCSS.
- **Key Capabilities**:
  - **Orders Inbox**: Review incoming requests, assign drivers, set trip prices, or reject with feedback reasons.
  - **Manual Booking**: Register orders placed via phone or messaging channels on behalf of corporate partners.
  - **Ongoing Trip Monitor**: Track active trips in real time and reassign drivers if necessary.
  - **Driver Directory**: Onboard drivers, review identity documents, and toggle active/blocked status.
  - **Company Split Management**: Configure revenue share percentages (`Driver %` / `HireD %`) per partner company.
  - **Two-Person Invoice Sign-Off**: Secure dual-approval mechanism for monthly B2B billing statements.
  - **Reports & Analytics**: Insights into operational efficiency, driver delays, billing anomalies, and financial reports.

### B2B Portal
- **Role**: Self-service web interface for corporate enterprise clients.
- **Tech Stack**: React, Vite, TypeScript, TailwindCSS.
- **Key Capabilities**:
  - **Order Placement**: Request transport services, select vehicle types, set pickup/drop points, and receive instant ETA estimates.
  - **Trip Tracking**: Monitor ongoing trips and access 6-digit trip closure OTPs to provide to drivers upon arrival.
  - **Trip History & Expenses**: Access historical trip logs, routes, and itemized expenses.
  - **Verified Statements**: View and download month-end invoices only after dual-admin approval.

### Driver App
- **Role**: Mobile application for drivers to handle trip execution and wallet management.
- **Tech Stack**: React Native (Expo / React Native Web), TailwindCSS.
- **Key Capabilities**:
  - **Driver Onboarding**: Upload identity and qualification documents (License, Aadhaar, PAN, PCC).
  - **Availability Toggle**: Set online/offline status and schedule availability calendars.
  - **Trip Execution**: View assigned trips, upload pre-trip verification selfies, start trips, and log expenses.
  - **OTP Trip Closure**: Complete trips by entering the 6-digit closing OTP received from the B2B partner.
  - **Driver Wallet**: Instant wallet updates with credited shares immediately upon trip closure.

### Backend
- **Role**: Central API server and business logic engine.
- **Tech Stack**: NestJS, TypeScript, Node.js, PostgreSQL.
- **Key Capabilities**:
  - **Modular Monolith Architecture**: Domain-driven modules (`auth`, `companies`, `orders`, `trips`, `drivers`, `payroll`, `wallet`, `invoices`).
  - **Atomic Financial Transactions**: Secure calculations for driver payouts and wallet balances during trip completion.
  - **Security & Authorization**: JWT authentication and Role-Based Access Control (RBAC).

---

## Technology Stack

| Layer | Technology / Tools |
|---|---|
| **Backend Architecture** | Modular Monolith (NestJS, TypeScript) |
| **Database** | Relational SQL Database (PostgreSQL with `pg` client pool) |
| **Admin Web Portal** | React, Vite, TypeScript, TailwindCSS, Lucide Icons |
| **B2B Business Portal** | React, Vite, TypeScript, TailwindCSS, Lucide Icons |
| **Driver Mobile App** | React Native (Expo / React Native Web), TailwindCSS |
| **Authentication & Security** | JWT (JSON Web Tokens), Argon2 Password Hashing, RBAC |
| **Diagrams & Docs** | Mermaid.js, Markdown |

---

## Repository Structure

```text
BuildMatrix/
├── admin-portal/          # Admin Control Web Portal (React + Vite + TypeScript)
├── b2b-portal/            # B2B Partner Web Portal (React + Vite + TypeScript)
├── driver-app/            # Driver Mobile Application (React Native)
├── backend/               # Modular Monolith SQL API Server (NestJS + TypeScript)
│   └── README.md          # NestJS Backend server setup & message variable guidelines
├── docs/                  # Technical & Architecture Documentation
│   ├── architecture.md    # System architecture, modular monolith design & API contracts
│   ├── database.md        # Database schema, collection/table purposes & 14 table definitions
│   ├── er-diagram.md      # Mermaid Entity-Relationship diagram
│   └── naming-conventions.md # Naming standards for DB, API, components & environment
└── README.md              # Root project overview & setup guide
```

---

## Prerequisites

Ensure the following software components are installed on your environment before setting up HireD:

- **Node.js**: `v18.x` or `v20.x` LTS
- **npm**: `v9.x` or higher
- **PostgreSQL**: `v14.x` or higher (Optional for local PostgreSQL setup; backend contains built-in SQL database fallback)
- **Git**: `v2.x`

---

## Installation

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/Buildathon-HireD-Brototype-2026/BuildMatrix.git
   cd BuildMatrix
   ```

2. **Install Backend Dependencies**:
   ```bash
   cd backend
   npm install
   ```

3. **Install Frontend & Mobile Dependencies**:
   ```bash
   # Admin Portal
   cd ../admin-portal
   npm install

   # B2B Portal
   cd ../b2b-portal
   npm install

   # Driver App
   cd ../driver-app
   npm install
   ```

---

## Environment Setup

Create `.env` configuration files in the respective directories based on the templates below:

### Backend (`backend/.env`)
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hired_db
JWT_SECRET=super_secret_jwt_key_hired_2026
JWT_EXPIRES_IN=24h
```

### Admin Portal (`admin-portal/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

### B2B Portal (`b2b-portal/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

### Driver App (`driver-app/.env`)
```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
```

---

## Running the Applications

### 1. Start Backend API Server
```bash
cd backend
npm run dev
```
*API Server runs on `http://localhost:5000`*

### 2. Start Admin Web Portal
```bash
cd admin-portal
npm run dev
```
*Admin Portal accessible at `http://localhost:3000`*

### 3. Start B2B Partner Portal
```bash
cd b2b-portal
npm run dev
```
*B2B Portal accessible at `http://localhost:3001`*

### 4. Start Driver Mobile App
```bash
cd driver-app
npm run dev
```
*Driver Mobile App accessible at `http://localhost:3002`*

---

## Database Setup

1. **Create PostgreSQL Database**:
   ```sql
   CREATE DATABASE hired_db;
   ```

2. **Run Schema Migrations**:
   ```bash
   cd backend
   npm run db:migrate
   ```

3. **Seed Initial Demo Data**:
   ```bash
   npm run db:seed
   ```

### Demo Accounts

| Role | Email | Password | Description |
|---|---|---|---|
| **Admin 1** | `admin1@hired.com` | `password123` | Operational Admin & Invoice Verifier 1 |
| **Admin 2** | `admin2@hired.com` | `password123` | Financial Reviewer & Invoice Verifier 2 |
| **B2B Partner 1** | `partner@apexlogistics.com` | `password123` | Apex Logistics Enterprise Account |
| **B2B Partner 2** | `partner@starimports.com` | `password123` | Star Imports Enterprise Account |
| **Driver 1** | `driver1@hired.com` | `password123` | Verified Driver Account |

---

## Testing

Execute the test suites for backend APIs and frontend applications:

```bash
# Run Backend Unit & Integration Tests
cd backend
npm test

# Run Admin Portal Tests
cd ../admin-portal
npm test

# Run B2B Portal Tests
cd ../b2b-portal
npm test

# Run Driver App Tests
cd ../driver-app
npm test
```

---

## Deployment

- **Backend API Server**: Containerized via Docker and deployed on cloud platforms (AWS ECS, GCP Cloud Run, or Render) connected to managed PostgreSQL (AWS RDS / GCP Cloud SQL).
- **Web Portals (Admin & B2B)**: Production SPA builds (`npm run build`) served via CloudFront / S3, Vercel, or Netlify CDN.
- **Driver Mobile App**: Compiled via Expo Application Services (EAS Build) into Android APK/AAB binaries and iOS IPA files for App Store distribution.

---

## Documentation

Detailed technical documentation and architecture design files are located in the [`docs/`](docs/) directory and backend package:

- [NestJS Backend Server Documentation](backend/README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/README.md)) — Complete NestJS API guide, module structure, and response message variable strategy.
- [System Architecture & API Design](docs/architecture.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/architecture.md)) — Details the modular monolith design, layer boundaries, execution workflows, and standard response envelopes.
- [Database Schema Documentation](docs/database.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/database.md)) — Exhaustive database documentation detailing the **business purpose of each of the 14 collections/tables**, schema specifications, foreign key links, and data integrity constraints.
- [Entity-Relationship (ER) Diagram](docs/er-diagram.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/er-diagram.md)) — Visual Mermaid ER diagram depicting table relationships, foreign keys, and cardinalities.
- [Naming Conventions](docs/naming-conventions.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/naming-conventions.md)) — Standardized naming rules for database columns, API endpoints, code variables, and environment settings.

---

## Team Members

- **BuildMatrix Team** (Buildathon 2026)
  - **Lead Software Architect & Backend Engineer**: Core System & Modular Monolith API
  - **Frontend Engineering Team**: Admin Web Portal & B2B Partner Portal
  - **Mobile Engineering Team**: Driver Mobile Application
