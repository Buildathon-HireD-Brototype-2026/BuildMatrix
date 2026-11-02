# HireD — Transportation Management System

HireD is a Phase 1 B2B Transportation Management System that digitizes the complete transport workflow—from order creation and trip execution to driver payouts and month-end company billing.

The platform connects partner companies, administrators, and drivers through three applications backed by a centralized API.

---

## Applications

| Application | Description |
|---|---|
| **Admin Portal** | Manage orders, trips, drivers, companies, payroll, statements, invoices, and operational reports. |
| **B2B Company Portal** | Create transport orders, track trips, view trip reports, and access verified monthly statements. |
| **Driver App** | Complete onboarding, manage documents, view assigned trips, record expenses, close trips with OTP, and view wallet earnings. |
| **Backend API** | Provides authentication, business logic, data persistence, trip workflows, payout calculations, and billing operations. |

---

## Core Workflow

1. A company creates a transport order, or an Admin records an order received through another channel.
2. Admin reviews and accepts or rejects the order.
3. An accepted order becomes a trip.
4. Admin assigns a driver.
5. The driver starts the trip and completes the journey.
6. The driver submits expenses and closes the trip using the completion OTP.
7. The system generates the trip report and calculates the driver payout.
8. The driver wallet is updated.
9. Monthly company statements are consolidated and verified by two administrators.
10. Verified statements become available to the partner company.

---

## Key Features

### Admin Portal
- Order review and management
- Trip creation, assignment, and monitoring
- Driver onboarding and document management
- Company management and payout split configuration
- Driver payroll and wallet records
- Trip expenses and reports
- Monthly statement consolidation and verification
- Invoice management and verification

### B2B Company Portal
- Company authentication
- Transport order creation and tracking
- Trip tracking with time estimation
- Trip reports
- Monthly statements and invoices
- Company-specific data access

### Driver App
- Driver login and onboarding
- Document upload and profile management
- Availability and assigned trip list
- Trip details and start selfie
- Trip execution and expense submission
- OTP-based trip closure
- Trip history and wallet

---

## System Architecture

HireD uses a centralized backend API to connect the three client applications:

```mermaid
flowchart TD
    Admin["Admin Web Portal<br/>(React 19 • Port 5173)"] -->|REST / JWT| Backend["HireD Backend API<br/>(NestJS Modular Monolith • Port 5000)"]
    B2B["B2B Company Portal<br/>(React 19 • Port 5174)"] -->|REST / JWT| Backend
    Driver["Driver Mobile App<br/>(React Native / Expo 57 • Port 8081)"] -->|REST / JWT| Backend
    Backend -->|SQL Connection Pool| DB[("PostgreSQL 14+ Database<br/>(Port 5432)")]
```

---

## Technology Stack

Refer to the individual application README files for the exact technologies, dependencies, and development commands.

- **Backend**: NestJS 10 and TypeScript
- **Database**: PostgreSQL 14+ (with automated in-memory fallback)
- **Admin Portal**: React 19, Vite 8, and TypeScript
- **B2B Company Portal**: React 19, Vite 8, and TypeScript
- **Driver App**: React Native (0.86), Expo SDK 57, and TypeScript

---

## Repository Structure

```text
BuildMatrix/
├── admin-portal/        # Admin Web Portal
├── b2b-portal/          # B2B Company Portal
├── backend/             # Backend API
├── driver-app/          # Driver Mobile App
├── docs/                # Shared technical documentation
└── README.md            # Project overview and onboarding
```

---

## Prerequisites

Install the following tools before starting development:

- **Node.js**: `v20.x` LTS or `v22.x` (`v18.x+` supported)
- **npm**: `v9.x` or `v10.x`
- **Git**: Installed and configured
- **Infisical CLI** *(Recommended)*: For centralized secrets injection across backend and frontends (`winget install Infisical.Infisical`, `brew install infisical/get-cli/infisical`, or `npm install -g @infisical/cli`)
- **PostgreSQL**: `v14.x` or higher, if using a local database *(or cloud PostgreSQL / automated fallback)*
- **Expo Go**: Or an appropriate native mobile development environment for the Driver App

---

## Local Development

### 1. Clone the repository:
```bash
git clone https://github.com/Buildathon-HireD-Brototype-2026/BuildMatrix.git
cd BuildMatrix
```

### 2. Install dependencies in each application:
```bash
cd backend && npm install
cd ../admin-portal && npm install
cd ../b2b-portal && npm install
cd ../driver-app && npm install
cd ..
```

### 3. Environment & Secrets Setup:

#### Option A: Infisical (Recommended — Zero Manual Configuration)
The repository contains pre-configured `.infisical.json` project mappings for all four applications.
1. Authenticate with Infisical once:
   ```bash
   infisical login
   ```
2. Run applications with `npm run dev:infisical`. Runtime secrets are automatically injected from the centralized vault.

> [!NOTE]
> **Auto-Migration on Boot — No Manual Seeding Needed**:
> Starting the backend via `npm run dev:infisical` automatically executes all pending database migrations on startup (`await runMigration()` in `src/main.ts`).
> Database seeding (`npm run db:seed`) is **not required** because the database already contains all operational data.

#### Option B: Standalone `.env` Files (Offline Fallback)
If developing offline without access to the central Infisical vault:
```bash
cp backend/.env.example backend/.env
cp admin-portal/.env.example admin-portal/.env
cp b2b-portal/.env.example b2b-portal/.env
cp driver-app/.env.example driver-app/.env
```
*(Refer to [Environment Setup](docs/environment.md) for full configuration details).*

### 4. Start the applications:

Open separate terminals for each service:

```bash
# Terminal 1 — Backend API (Port 5000)
# (Automatically runs database migrations on startup with injected secrets)
cd backend && npm run dev:infisical
# Fallback without Infisical: npm run start:dev

# Terminal 2 — Admin Portal (Port 5173)
cd admin-portal && npm run dev:infisical
# Fallback without Infisical: npm run dev

# Terminal 3 — B2B Company Portal (Port 5174)
cd b2b-portal && npm run dev:infisical
# Fallback without Infisical: npm run dev

# Terminal 4 — Driver App Web Mode (Port 8081)
cd driver-app && npm run web:infisical
# For Expo Go mobile QR code: npm run start:infisical
# Fallback without Infisical: npm run web
```

---

## Local Development URLs

| Application | Local URL |
|---|---|
| **Backend API** | [http://localhost:5000](http://localhost:5000) (Base: `/api/v1`) |
| **Interactive Swagger API Documentation** | [http://localhost:5000/api/docs](http://localhost:5000/api/docs) |
| **Admin Portal** | [http://localhost:5173](http://localhost:5173) |
| **B2B Company Portal** | [http://localhost:5174](http://localhost:5174) |
| **Driver App Web** | [http://localhost:8081](http://localhost:8081) |

---

## Documentation

| Document | Description |
|---|---|
| [Architecture](docs/architecture.md) | System architecture and application boundaries |
| [API Documentation](docs/api-documentation.md) | API endpoints, conventions, and schemas |
| [Database](docs/database.md) | Database schema, migrations, and relationships |
| [Environment Setup](docs/environment.md) | Environment variables and secrets |
| [Installation](docs/installation.md) | Detailed local setup instructions |
| [Deployment](docs/deployment.md) | Deployment and release configuration |
| [Security](docs/security.md) | Authentication and security practices |
| [Testing](docs/testing.md) | Testing strategy and verification |
| [Workflows](docs/workflows.md) | Business workflows and state transitions |
| [Roles & Permissions](docs/roles-and-permissions.md) | User roles, data isolation, and RBAC rules |
| [Known Issues](docs/known-issues.md) | Known limitations and workarounds |
| [Naming Conventions](docs/naming-conventions.md) | Codebase naming standards |
| [Technical Decisions](docs/technical-decisions.md) | Architecture decision records |
| [Release Process](docs/release-process.md) | Release lifecycle, versioning, and rollback |
| [Troubleshooting](docs/troubleshooting.md) | Common setup and runtime fixes |
| [Entity-Relationship Diagram](docs/er-diagram.md) | Visual database schema relationships |
| [Contributing](docs/contributing.md) | Contribution standards and PR guidelines |

---

## Application Documentation

- [Backend API Documentation](backend/README.md)
- [Admin Portal Documentation](admin-portal/README.md)
- [B2B Company Portal Documentation](b2b-portal/README.md)
- [Driver App Documentation](driver-app/README.md)

---

## Contributing

1. Create a feature branch from the team's `dev` development branch (`git checkout -b feature/your-feature-name`).
2. Follow the repository's naming conventions and Conventional Commits format.
3. Run the relevant tests and build checks across workspaces before submitting changes.
4. Open a pull request targeting `dev` with a clear description of the changes.
5. Ensure changes pass peer review before merging. Refer to [Contributing Guide](docs/contributing.md) for full details.

---

## Project Scope & Phase 1 PRD Exclusions

This repository implements **HireD Phase 1** (verified September 30, 2026). The following scope boundaries apply:

| Feature | Phase 1 PRD Position |
|---|---|
| **Driver document verification** | Formal verification checklist is out of scope |
| **Payout split** | Set manually by Admin per company |
| **Payout calculation** | Automated when a trip closes |
| **Completion OTP** | Generated by the system, shown to the partner, entered by the driver |
| **Statement verification** | Statement creator plus one other Admin (two-person verification) |
| **B2B payment gateway** | Out of scope; payment happens outside the platform |
| **Driver accept/reject trip** | Out of scope; drivers are assigned directly without an accept/reject gate |
| **Admin permission tiers** | Out of scope; all Admin accounts have equal full access |
| **WhatsApp booking automation** | Out of scope |
