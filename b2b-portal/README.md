# 🏢 HireD TMS — B2B Corporate Partner Web Portal

The **HireD B2B Portal** is an enterprise self-service web application designed for corporate partner clients to request commercial transport services, monitor ongoing dispatches in real time, view trip closure OTP codes, audit itemized expenses, and access verified monthly billing statements.

Built with **React 19**, **Vite 8**, **TypeScript**, and **CSS Design System Tokens**.

---

## 📑 Table of Contents

- [1. Purpose & Core Responsibilities](#1-purpose--core-responsibilities)
- [2. Technology Stack](#2-technology-stack)
- [3. Internal Folder Structure](#3-internal-folder-structure)
- [4. Prerequisites](#4-prerequisites)
- [5. Environment Configuration](#5-environment-configuration)
- [6. Installation & Development](#6-installation--development)
- [7. Build, Lint & Quality Assurance](#7-build-lint--quality-assurance)
- [8. Integration & Key Workflows](#8-integration--key-workflows)
- [9. Troubleshooting & Common Issues](#9-troubleshooting--common-issues)
- [10. Related Documentation](#10-related-documentation)

---

## 1. Purpose & Core Responsibilities

The B2B Portal provides a secure, streamlined digital portal for corporate logistics partners:

- **Self-Service Order Intake**: Creating commercial transport requests with mandatory pickup/delivery addresses, scheduled departure dates/times, vehicle preference classes, passenger counts, and cargo notes.
- **Real-Time Address Resolution**: Server-proxied address autocomplete that queries Google Places via the NestJS backend to keep API keys secure.
- **Automated Route & Fare Estimation**: Automatic calculation of estimated duration, distance (km), and corporate fare before order dispatch.
- **Live Dispatch & Milestone Tracking**: Tracking assigned vehicles and drivers through departure, in-transit progress, and final destination arrival.
- **Client Closing OTP Access**: Viewing the 6-digit numeric closure OTP on the trip details screen to hand over to the driver upon delivery.
- **Corporate Account & Document Verification**: Viewing company profile details, uploading required registration documents, and tracking onboarding approval status.
- **Billing Statements & Invoices**: Auditing monthly statement summaries with itemized trip breakdowns and corporate rate verification.

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Framework** | React | `^19.2.8` | Component-driven frontend architecture |
| **Build Tool** | Vite | `^8.3.0` | Development server bound to port `5174` & production bundler |
| **Language** | TypeScript | `~6.0.2` | Strict compile-time typing |
| **Styling** | CSS Design Tokens & TailwindCSS | `^4.3.3` | Fluid responsive design with CSS variables (`portal.css`, `theme.css`) |
| **Icons** | Lucide React | `^1.52.0` | Clean vector iconography |
| **Routing** | React Router | `^7.18.4` | Route management and protected partner authentication guards |
| **HTTP Client** | Axios | `^1.12.0` | REST API communication with automated token management |
| **Validation** | Zod | `^4.6.5` | Type-safe form validation schemas |
| **Testing** | Playwright & Node Test Runner | `^1.63.0` | Responsive layout checks and end-to-end testing |

---

## 3. Internal Folder Structure

```text
b2b-portal/
├── src/
│   ├── assets/                    # Design System stylesheets
│   │   ├── portal.css             # Shell layout, navbar, sidebar, and drawer tokens
│   │   ├── theme.css              # Dark/light mode theme variables
│   │   └── styles.css             # Form controls, inputs, and button components
│   │
│   ├── components/                # Layout & Shared UI
│   │   ├── common/                # HireD brand logo, empty states, placeholder views
│   │   ├── layout/                # CompanyLayout, Navbar (with breadcrumbs), Sidebar, navigation
│   │   └── ui/                    # Modals, form fields, password inputs
│   │
│   ├── features/                  # Domain Feature Modules
│   │   ├── auth/                  # Partner login, forgot password, reset flow, context
│   │   ├── dashboard/             # Corporate dashboard overview, metric cards, action shortcuts
│   │   ├── orders/                # Order creation wizard, validation schemas, orders table
│   │   ├── trips/                 # Live trip tracking, driver milestones, closing OTP display
│   │   └── profile/               # Company profile inspection & document verification
│   │
│   ├── hooks/                     # Custom React hooks (useTheme, useZodForm)
│   ├── services/                  # Global Axios client (`api.ts`) with Bearer token injection
│   ├── utils/                     # Error handling, constants, and date formatting utilities
│   └── app/                       # Application entry point & router definitions
│
├── tests/                         # Automated smoke, responsive, and Playwright tests
├── public/                        # Static brand assets
├── package.json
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
| `VITE_APP_ENV` | String | `development` | Application environment mode |

> [!NOTE]
> **No Google Maps API Key Needed in Frontend**: The B2B Portal delegates address autocomplete to the backend's server-side proxy endpoint (`GET /api/v1/geo/places/autocomplete`). The Google Maps key resides safely in `backend/.env`.

---

## 6. Installation & Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Infisical Secrets Setup (Recommended)

The B2B Portal connects to Infisical via `.infisical.json` and `.infisical.yaml` using the `--env=front` scope.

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
# Recommended: Development mode with Infisical secrets injection (port 5174)
npm run dev:infisical

# Standalone development mode with local .env file
npm run dev
```

Open your browser at: **[http://localhost:5174](http://localhost:5174)**.

---

## 7. Build, Lint & Quality Assurance

```bash
# Typecheck and create production bundle in dist/
npm run build

# Run fast code linting via Oxlint
npm run lint

# Run unit and integration tests
npm test

# Run Playwright responsive tests
npm run test:responsive

# Preview production build locally
npm run preview
```

---

## 8. Integration & Key Workflows

### 1. Order Creation Wizard (`/orders/create`)
- Partners input pickup address, drop-off destination, scheduled pickup date/time, vehicle category, passenger count, and cargo details.
- Validates that pickup times are scheduled in the future and automatically converts local time to UTC.
- On submission, navigates to `/orders` and displays the generated order reference code (e.g. `ORD-1001`).

### 2. Live Trip Oversight & Closing OTP (`/trips/:id`)
- Corporate partners monitor their dispatches from assignment through departure and transit.
- Displays the client's **6-Digit Closure OTP** prominently on the trip details screen. The delivery receiver shares this code with the driver upon arrival to authorize trip completion.
- Displays the agreed corporate fare alongside a transparent breakdown of the driver share and company split.

### 3. Account Enumeration Protection
- The password recovery flow at `/forgot-password` always returns a generic success confirmation to prevent malicious scanning of registered enterprise emails.

### 4. Authentication & Automated Cookie Token Refresh
- Access tokens are stored in runtime JavaScript memory (Zustand store) to safeguard against XSS exfiltration.
- Refresh token rotation (`POST /api/v1/company/refresh`) is conducted using Axios with `withCredentials: true`. The web browser sends the request without a body; the backend automatically reads the `company_refreshToken` `HttpOnly` cookie and issues a fresh token pair. Outbound requests automatically attach the active `Authorization: Bearer <token>` header.

---

## 9. Troubleshooting & Common Issues

### 1. Port 5174 in Use
The B2B Portal is configured to use port `5174` so it does not conflict with the Admin Portal on `5173`. If port 5174 is blocked, you can pass another port:
```bash
npx vite --port 5175
```

### 2. "Account Under Review" Gate Modal
If your company profile status is `onboarding` or `under_review`, order creation will be restricted until an administrator verifies the account. You can log in as Admin at `http://localhost:5173` to activate the company.

---

## 10. Phase 1 Scope & Operational Constraints

In accordance with the verified HireD Phase 1 PRD:
- **Tenant Isolation**: B2B Partners strictly access only their own company's transport orders, ongoing trips, trip reports, and published statements.
- **External Institutional Settlement**: Commercial payments happen outside the platform (via bank transfer/NEFT/RTGS); in-app payment gateways are strictly out of scope for Phase 1.
- **Closing OTP Handover**: The 6-digit trip completion OTP is generated by the system, visible on the partner's trip details screen, and handed over to the driver upon delivery.

---

## 11. Related Documentation

- 📖 **[Root Documentation](../README.md)**: System architecture and onboarding.
- 📖 **[Backend API Server Documentation](../backend/README.md)**: REST API routes and database schema.
- 📖 **[Admin Portal Documentation](../admin-portal/README.md)**: Admin control portal.
- 📖 **[Driver App Documentation](../driver-app/README.md)**: Driver mobile application.
- 📖 **[Roles & Permissions Guide](../docs/roles-and-permissions.md)**: RBAC architecture and data isolation rules.
