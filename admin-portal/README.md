# 🏢 HireD TMS — Admin Control Web Portal

The **HireD Admin Portal** is an enterprise-grade operational command center and compliance administration dashboard for fleet dispatchers, compliance officers, and platform administrators.

Built with **React 19**, **Vite 8**, **TypeScript**, and **TailwindCSS 4**.

---

## 📑 Table of Contents

- [1. Purpose & Core Responsibilities](#1-purpose--core-responsibilities)
- [2. Technology Stack](#2-technology-stack)
- [3. Internal Folder Structure](#3-internal-folder-structure)
- [4. Prerequisites](#4-prerequisites)
- [5. Environment Configuration](#5-environment-configuration)
- [6. Installation & Development](#6-installation--development)
- [7. Build, Lint & Quality Assurance](#7-build-lint--quality-assurance)
- [8. Integration & Authentication](#8-integration--authentication)
- [9. Troubleshooting & Common Issues](#9-troubleshooting--common-issues)
- [10. Related Documentation](#10-related-documentation)

---

## 1. Purpose & Core Responsibilities

The Admin Portal enables platform administrators to manage the complete transport supply chain:

- **Fleet & Driver Compliance**: Reviewing newly registered drivers in a paginated KYC verification queue, inspecting document dossiers (driving license, Aadhaar, PAN, RC) with Cloudflare R2 preview links, and approving or rejecting submissions with structured feedback.
- **Order Dispatch & Vehicle Matching**: Reviewing inbound transport requests from corporate partners, assigning qualified drivers, and monitoring automated route calculations.
- **Live Trip Oversight**: Tracking dispatches from assignment through pre-trip selfie verification, departure, transit, and OTP-verified delivery.
- **Corporate Account Management**: Creating B2B enterprise client accounts, updating customized driver/company revenue share splits, and managing company statuses (`active`, `suspended`, `under_review`).
- **Two-Person Billing Verification**: Dual-admin invoice review workflow requiring sign-off from two independent administrators prior to monthly corporate statement settlement.
- **System Settings Management**: Real-time toggling of driver signup OTP verification between Strict Mode (real SMS delivery) and Bypass Mode (demo OTP).

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Framework** | React | `^19.2.8` | Declarative UI with functional components & hooks |
| **Build Tool** | Vite | `^8.3.0` | Fast HMR development server & production bundler |
| **Language** | TypeScript | `~6.0.2` | Strict type safety and compilation |
| **Styling** | TailwindCSS | `^4.3.3` | Utility-first styling via `@tailwindcss/vite` |
| **Routing** | React Router | `^7.18.4` | Declarative routing with protected role-based route guards |
| **Icons** | Lucide React | `^1.52.0` | Vector icon library |
| **Validation** | Zod | `^4.6.5` | Runtime schema validation |
| **Linter** | Oxlint | `^1.81.0` | High-performance linter |

---

## 3. Internal Folder Structure

The application adopts a feature-sliced architecture where business domains are grouped into distinct feature modules:

```text
admin-portal/
├── src/
│   ├── components/                # Shared UI Components
│   │   ├── common/                # Buttons, Inputs, Badges, Modals, Pagination
│   │   └── layout/                # Admin shell, Sidebar navigation, Header
│   │
│   ├── features/                  # Domain Feature Slices
│   │   ├── auth/                  # Admin authentication, login screen, session store
│   │   ├── companies/             # B2B partner management, document review, split ratios
│   │   ├── drivers/               # Driver directory, KYC inspection queue & dossier modal
│   │   ├── orders/                # Order intake, accept/reject modal, driver assignment
│   │   ├── trips/                 # Active trip monitoring, photo verification, milestone logs
│   │   ├── invoices/              # Monthly corporate billing & dual-admin verification
│   │   └── settings/              # Driver OTP bypass toggles & demo OTP settings
│   │
│   ├── routes/                    # Route registry (`routes.tsx`) with protected guards
│   ├── services/                  # Centralized HTTP API client (`apiClient.ts`)
│   ├── styles/                    # Global stylesheet & Tailwind root (`index.css`)
│   ├── types/                     # Shared TypeScript type definitions
│   └── utils/                     # Formatters, status helpers, date parsers
│
├── public/                        # Static assets & brand imagery
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 4. Prerequisites

- **Node.js**: `v20.x` LTS or `v22.x` (v18+ supported).
- **npm**: `v9.x` or higher.
- **HireD Backend API**: Running on port `5000` (see [Backend README](../backend/README.md)).

---

## 5. Environment Configuration

Copy the example file to `.env`:

```bash
cp .env.example .env
```

### Environment Variables

| Variable | Type | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | String | `http://localhost:5000/api/v1` | URL of the HireD Backend REST API |
| `VITE_APP_ENV` | String | `development` | Application environment label |

---

## 6. Installation & Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Infisical Secrets Setup (Recommended)

The Admin Portal is mapped to Infisical via `.infisical.json` and `.infisical.yaml` using the `--env=front` environment scope.

1. **Install Infisical CLI** (if not already installed):
   - **Windows**: `winget install Infisical.Infisical` or `npm install -g @infisical/cli`
   - **macOS**: `brew install infisical/get-cli/infisical`
   - **Linux**: `curl -1sLf 'https://dl.cloudsmith.io/public/infisical/infisical-cli/setup.deb.sh' | sudo -E bash && sudo apt-get install -y infisical`
2. **Authenticate with Vault**:
   ```bash
   infisical login
   ```
3. **Pull Local `.env` (Optional / Offline)**:
   ```bash
   npm run pull:env
   ```

### 3. Start Development Server

```bash
# Recommended: Development mode with Infisical secrets injection (port 5173)
npm run dev:infisical

# Standalone development mode with local .env file
npm run dev
```

Open your browser at: **[http://localhost:5173](http://localhost:5173)**.

---

## 7. Build, Lint & Quality Assurance

```bash
# Typecheck and create production bundle in dist/
npm run build

# Run fast code linting via Oxlint
npm run lint

# Run automated tests
npm test

# Preview production build locally
npm run preview
```

---

## 8. Integration & Authentication

The Admin Portal interacts with the backend exclusively through `src/services/apiClient.ts`:

- **In-Memory Access Token Storage**: On successful login (`POST /api/v1/admin/login`), short-lived access tokens are held in JavaScript runtime memory (Zustand auth store) to prevent XSS exfiltration.
- **Automated HttpOnly Cookie Token Refresh**: Token rotation (`POST /api/v1/admin/refresh`) is executed via `credentials: 'include'`. The web browser sends the request without a body; the backend automatically reads the `admin_refreshToken` `HttpOnly` cookie and re-issues refreshed tokens.
- **Automatic Bearer Injection**: Every outbound API request automatically attaches the active `Authorization: Bearer <token>` header via request interceptors.
- **Seamless 401 Session Recovery**: When an API call receives a `401 Unauthorized`, `apiClient` queues concurrent requests, triggers background token refresh via the cookie, and replays failed calls transparently. If refresh fails, it redirects to `/login`.

---

## 9. Troubleshooting & Common Issues

### 1. Port 5173 in Use
If port 5173 is occupied, Vite will automatically switch to `5174` or `5175`. If that happens, you can specify the port explicitly:
```bash
npx vite --port 5173
```

### 2. CORS Errors in Browser Console
Ensure the backend `CORS_ORIGIN` configuration includes `http://localhost:5173`.

### 3. API Connection Refused (`ERR_CONNECTION_REFUSED`)
Verify the NestJS backend is running at `http://localhost:5000/api/v1` by checking:
```bash
curl http://localhost:5000/api/v1/health
```

---

## 10. Phase 1 Scope & Operational Constraints

In accordance with the verified HireD Phase 1 PRD:
- **No Admin Tiers**: All Admin accounts have equal full access across all operational modules.
- **Two-Person Verification**: At least two distinct Admin accounts must exist to complete monthly corporate statement sign-off (created_by != verified_by).
- **Manual Payout Splits**: Admin manually configures company payout split percentages (e.g., 30% Driver / 70% Company).
- **Direct Dispatch Assignment**: Admin directly assigns drivers to trips; drivers do not accept or reject assigned trips.
- **Document Verification**: A formal external verification checklist is out of scope for Phase 1.

---

## 11. Related Documentation

- 📖 **[Root Documentation](../README.md)**: System overview, architecture, and onboarding.
- 📖 **[Backend API Server Documentation](../backend/README.md)**: API routes and database schema.
- 📖 **[B2B Company Portal Documentation](../b2b-portal/README.md)**: Corporate client booking portal.
- 📖 **[Driver App Documentation](../driver-app/README.md)**: Driver mobile application.
- 📖 **[Roles & Permissions Guide](../docs/roles-and-permissions.md)**: RBAC architecture and data isolation rules.
