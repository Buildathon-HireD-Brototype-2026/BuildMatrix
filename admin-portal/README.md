# 🏢 HireD TMS — Admin Control Web Portal

The **HireD Admin Portal** is an enterprise-grade operational command center and financial administration dashboard for fleet managers, dispatchers, and platform administrators.

Built with **React 19**, **Vite**, **TypeScript**, and **TailwindCSS**.

---

## 📑 Table of Contents

1. [Overview & Tech Stack](#-overview--tech-stack)
2. [Quick Start: Normal Mode (Local `.env`)](#-quick-start-normal-mode-local-env)
3. [Quick Start: Infisical Mode (Centralized Secrets)](#-quick-start-infisical-mode-centralized-secrets)
4. [Environment Configuration](#-environment-configuration)
5. [Key Operational Capabilities](#-key-operational-capabilities)
6. [Folder & Feature Slice Structure](#-folder--feature-slice-structure)
7. [API Integration & Endpoints Consumed](#-api-integration--endpoints-consumed)
8. [Build, Lint & Production Deployment](#-build-lint--production-deployment)

---

## 🛠️ Overview & Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React 19 (Functional Components, Hooks) |
| **Build Tool** | Vite 8 (Fast HMR & Optimized Production Bundles) |
| **Language** | TypeScript (~6.0) with Strict Type Checking |
| **Styling** | TailwindCSS 4, Custom Design System Tokens (`theme.css`) |
| **Icons** | Lucide React, Material Symbols Outlined |
| **Routing** | React Router v7 (`createBrowserRouter`, Protected Route Guards) |
| **Data Validation** | Zod schemas |
| **HTTP Client** | Native Fetch Wrapper (`apiClient.ts`) with Bearer Token Injection |

---

## ⚡ Quick Start: Normal Mode (Local `.env`)

### 1. Install Dependencies
```bash
cd admin-portal
npm install
```

### 2. Configure Local Environment (`.env`)
Create a `.env` file in `admin-portal/`:
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

### 3. Start Local Development Server
```bash
npm run dev
```
The Admin Portal will be available at: **[http://localhost:5173](http://localhost:5173)**

---

## 🔐 Quick Start: Infisical Mode (Centralized Secrets)

The Admin Portal supports zero-config secret injection via [Infisical](https://infisical.com). The repository contains `.infisical.json` linking workspace `b289696d-a97c-4a5a-8a52-f9f41ab4929c` (environment: `front`).

### Option A: Direct Runtime Injection
Run the Vite development server with secrets injected directly into process memory without needing a local `.env`:
```bash
npm run dev:infisical
# Executes: infisical run --env=front -- vite
```

### Option B: Pull Secrets to Local `.env`
Export current secrets from the Infisical vault to a local `.env` file:
```bash
npm run pull:env
# Executes: infisical export --env=front --format=dotenv > .env

# Then run standard dev
npm run dev
```

---

## ⚙️ Environment Configuration

| Variable | Type | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | String | `http://localhost:5000/api/v1` | URL of the HireD Backend NestJS API |

---

## 🔑 Key Operational Capabilities

### 1. ⚙️ System & Authentication Settings (`/admin/settings`)
- **Driver Signup OTP Verification Toggle**: Switch between **Strict Mode** (real SMS OTP delivery required) and **Bypass Mode** (testing/demonstration bypass).
- **Configurable Demo OTP**: Customize the accepted demo/bypass OTP PIN code (e.g. `123456`).
- Live badge state indicators (`Strict Mode Active` vs `Bypass Mode Active`).
- Runtime environment details & audit notice logs.

### 2. 🪪 Driver Compliance & KYC Inspection Queue (`/admin/drivers`)
- **KYC Queue**: Paginated overview of all newly registered drivers awaiting credential review.
- **Dossier Inspection Modal**: Full modal view displaying driver's profile, contact info, driving license, Aadhaar card, PAN card, and vehicle RC with secure Cloudflare R2 preview links.
- **Approve / Reject Actions**: One-click approval to activate fleet drivers, or rejection with customized reason codes and field-level feedback.

### 3. 📦 Orders Inbox & Dispatch Manager (`/admin/orders`)
- Real-time intake of pending transport requests submitted by B2B corporate partners.
- Distance, ETA, and pricing calculations.
- Dynamic driver assignment and instant trip generation.

### 4. 🚖 Live Ongoing Trip Monitor (`/admin/trips`)
- Monitor active dispatches, pickup/drop locations, and transit status.
- Verification selfie audit logs captured before driver departure.
- Dynamic driver reassignment in case of vehicle breakdown or operational delay.

### 5. 🤝 Corporate Partners & Revenue Split Config (`/admin/companies`)
- Directory of active enterprise clients.
- Company compliance documents and GST verification.
- **Custom Split Ratios**: Configure revenue share percentages (`Driver %` vs `HireD %`) per partner company.

### 6. ✍️ Two-Person Invoice Verification Sign-Off (`/admin/invoices`)
- Monthly consolidated corporate billing statements.
- **Dual-Admin Authorization Workflow**: Mandates distinct approvals (Admin 1 + Admin 2) before statements can be published and accessed by corporate clients.

---

## 📂 Folder & Feature Slice Structure

```text
admin-portal/
├── public/                    # Static assets & brand icons
├── src/
│   ├── app/                   # Routing configuration & guards
│   │   ├── config.ts          # Route constants (ROUTES.ADMIN.*)
│   │   └── routes.tsx         # BrowserRouter configuration & ProtectedRoute guards
│   │
│   ├── assets/                # Logos, SVG icons, and typography tokens
│   │   └── theme.css          # Design system color tokens & variables
│   │
│   ├── components/            # Design System UI Library
│   │   ├── common/            # Atomic and reusable components
│   │   │   ├── Badge/         # Status pills (primary, warning, success, live)
│   │   │   ├── Button/        # Primary, secondary, outline, destructive buttons
│   │   │   ├── DataTable/     # Paginated table with custom cell renderers
│   │   │   ├── EmptyState/    # Empty and placeholder states
│   │   │   ├── Input/         # Form inputs with validation and error states
│   │   │   ├── Loader/        # Loading spinners and overlays
│   │   │   └── Modal/         # Accessible overlay dialog modals
│   │   └── layout/            # Layout shell
│   │       ├── AdminLayout/   # Top-level shell with responsive Sidebar & Navbar
│   │       ├── Navbar/        # Header bar, theme switcher & profile actions
│   │       ├── PageContainer/ # Consistent page wrapper
│   │       └── Sidebar/       # Navigation menu links
│   │
│   ├── features/              # Feature Domain Slices
│   │   ├── auth/              # Admin login & session management
│   │   ├── companies/         # B2B company directory & revenue split management
│   │   ├── dashboard/         # Executive metrics, charts & quick actions
│   │   ├── drivers/           # Driver list, KYC queue & KycInspectionModal
│   │   ├── expenses/          # Fleet expense audit logs
│   │   ├── invoices/          # Dual-admin invoice verification sign-off
│   │   ├── orders/            # Orders inbox & driver dispatch
│   │   ├── payroll/           # Driver settlements & revenue ledger
│   │   ├── reports/           # Analytics export & operational reporting
│   │   ├── settings/          # System Settings (Driver OTP toggle & demo code)
│   │   ├── trips/             # Live trip monitoring & status tracking
│   │   ├── users/             # Admin staff accounts & RBAC permissions
│   │   └── wallet/            # Driver digital balances
│   │
│   ├── hooks/                 # Custom React hooks (useAuth, useTheme)
│   └── services/              # API Client & Axios interceptors
│       └── apiClient.ts       # Unified API client with JWT bearer auth
│
├── package.json               # Dependencies & scripts
├── tsconfig.json              # TypeScript compiler configuration
└── vite.config.ts             # Vite bundler & development server configuration
```

---

## 🌐 API Integration & Endpoints Consumed

The Admin Portal interacts with the backend through authenticated REST endpoints (`Authorization: Bearer <token>`):

| Domain | Method | Endpoint | Description |
|---|---|---|---|
| **Auth** | `POST` | `/api/v1/auth/admin/login` | Administrator login |
| **Settings** | `GET` | `/api/v1/admin/settings` | Retrieve platform settings & OTP toggle status |
| **Settings** | `PATCH` | `/api/v1/admin/settings/driver-auth` | Update driver signup verification mode & demo OTP |
| **Drivers KYC** | `GET` | `/api/v1/admin/drivers/kyc/queue` | Paginated queue of drivers awaiting KYC |
| **Drivers KYC** | `GET` | `/api/v1/admin/drivers/kyc/:id` | Full driver dossier with presigned R2 preview links |
| **Drivers KYC** | `POST` | `/api/v1/admin/drivers/kyc/:id/approve` | Approve driver KYC dossier |
| **Drivers KYC** | `POST` | `/api/v1/admin/drivers/kyc/:id/reject` | Reject driver KYC dossier with feedback |
| **Companies** | `GET` | `/api/v1/companies` | List registered B2B companies |
| **Companies** | `PATCH` | `/api/v1/companies/:id/split` | Update driver vs company split ratio |
| **Orders** | `GET` | `/api/v1/orders` | List and filter transport orders |
| **Orders** | `PATCH` | `/api/v1/orders/:id/assign` | Assign driver to pending order |
| **Trips** | `GET` | `/api/v1/trips` | Ongoing trips & tracking data |
| **Invoices** | `GET` | `/api/v1/invoices` | Monthly billing statements |
| **Invoices** | `POST` | `/api/v1/invoices/:id/verify` | Dual-admin invoice sign-off |

---

## 📦 Build, Lint & Production Deployment

```bash
# Verify TypeScript compilation & create optimized production bundle
npm run build

# Run Oxlint static analysis
npm run lint

# Preview production build locally
npm run preview
```
Production assets are generated in `dist/` ready to be served via Nginx, AWS CloudFront / S3, or Vercel.
