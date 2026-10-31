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

HireD uses a centralized backend API to connect the three applications:

```mermaid
flowchart TD
    Admin["Admin Web Portal<br/>(Port 5173)"] -->|REST / JWT| Backend["HireD Backend API<br/>(Port 5000 / NestJS)"]
    B2B["B2B Company Portal<br/>(Port 5174)"] -->|REST / JWT| Backend
    Driver["Driver Mobile App<br/>(Port 8081 / Expo)"] -->|REST / JWT| Backend
    Backend --> DB[("PostgreSQL Database<br/>(Port 5432)")]
```

```text
┌─────────────────────────┐      ┌─────────────────────────┐      ┌─────────────────────────┐
│    Admin Web Portal     │      │   B2B Company Portal    │      │    Driver Mobile App    │
│ (React 19 / Port 5173)  │      │ (React 19 / Port 5174)  │      │ (Expo 57 / Port 8081)   │
└────────────┬────────────┘      └────────────┬────────────┘      └────────────┬────────────┘
             │                                │                                │
             └────────────────────────────────┼────────────────────────────────┘
                                              │ REST API (JSON / Bearer JWT)
                                              ▼
                             ┌───────────────────────────────────┐
                             │         HireD Backend API         │
                             │      NestJS Modular Monolith      │
                             │            (Port 5000)            │
                             └─────────────────┬─────────────────┘
                                               │ SQL Pool (pg)
                                               ▼
                             ┌───────────────────────────────────┐
                             │       PostgreSQL 14+ Database     │
                             │             (Port 5432)           │
                             └───────────────────────────────────┘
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
- **PostgreSQL**: `v14.x` or higher, if using a local database *(or use the built-in automated in-memory SQL fallback)*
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

### 3. Configure environment variables:
Configure each application's environment variables using its `.env.example` file (or via Infisical). Refer to [Environment Setup](docs/environment.md) for full configuration details:
```bash
cp backend/.env.example backend/.env
cp admin-portal/.env.example admin-portal/.env
cp b2b-portal/.env.example b2b-portal/.env
cp driver-app/.env.example driver-app/.env
```

### 4. Run database migrations & seed:
```bash
cd backend
npm run db:migrate
npm run db:seed
cd ..
```

### 5. Start the applications:
Open separate terminals for each service:
```bash
# Terminal 1 — Backend API (Port 5000)
cd backend && npm run start:dev

# Terminal 2 — Admin Portal (Port 5173)
cd admin-portal && npm run dev

# Terminal 3 — B2B Company Portal (Port 5174)
cd b2b-portal && npm run dev

# Terminal 4 — Driver App Web Mode (Port 8081)
cd driver-app && npm run web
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

Features outside the verified Phase 1 PRD should not be considered part of the release unless they have been separately approved and documented.
