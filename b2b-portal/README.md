# 🏢 HireD TMS — B2B Corporate Partner Web Portal

The **HireD B2B Portal** is an enterprise self-service web application designed for corporate partner clients to request commercial transport services, monitor ongoing dispatches in real time, view trip closure OTP codes, audit itemized expenses, and access verified monthly billing statements.

Built with **React 19**, **Vite**, **TypeScript**, and **TailwindCSS**.

---

## 📑 Table of Contents

1. [Overview & Tech Stack](#-overview--tech-stack)
2. [Quick Start: Normal Mode (Local `.env`)](#-quick-start-normal-mode-local-env)
3. [Quick Start: Infisical Mode (Centralized Secrets)](#-quick-start-infisical-mode-centralized-secrets)
4. [Environment Configuration](#-environment-configuration)
5. [Key Capabilities & Workflows](#-key-capabilities--workflows)
6. [Folder & Feature Slice Structure](#-folder--feature-slice-structure)
7. [API Integration & Endpoints Consumed](#-api-integration--endpoints-consumed)
8. [Automated Testing & Build Verification](#-automated-testing--build-verification)

---

## 🛠️ Overview & Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React 19 (Functional Components & Hooks) |
| **Build Tool** | Vite 8 (Port `5174`) |
| **Language** | TypeScript (~6.0) |
| **Styling** | TailwindCSS 4, Design System Theme Tokens (`theme.css`) |
| **Icons** | Lucide React |
| **Routing** | React Router v7 (`createBrowserRouter`, Protected Route Guards) |
| **State & Context** | React Context (`AuthContext`, `ThemeContext`) |
| **Validation** | Zod schemas |
| **Testing** | Playwright (E2E & Responsive Checks), Node Test Runner |

---

## ⚡ Quick Start: Normal Mode (Local `.env`)

### 1. Install Dependencies
```bash
cd b2b-portal
npm install
```

### 2. Configure Local Environment (`.env`)
Create a `.env` file in `b2b-portal/`:
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

### 3. Start Local Development Server
```bash
npm run dev
```
The B2B Portal runs at: **[http://localhost:5174](http://localhost:5174)**

---

## 🔐 Quick Start: Infisical Mode (Centralized Secrets)

The B2B Portal supports zero-config secret injection via [Infisical](https://infisical.com). The repository contains `.infisical.json` linking workspace `b289696d-a97c-4a5a-8a52-f9f41ab4929c` (environment: `front`).

### Option A: Direct Runtime Injection
Start Vite directly with secrets dynamically injected:
```bash
npm run dev:infisical
# Executes: infisical run --env=front -- vite --port 5174
```

### Option B: Pull Secrets to Local `.env`
Export current secrets from the Infisical vault:
```bash
npm run pull:env
# Executes: infisical export --env=front --format=dotenv > .env

# Then start standard dev
npm run dev
```

---

## ⚙️ Environment Configuration

| Variable | Type | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | String | `http://localhost:5000/api/v1` | URL of the HireD Backend NestJS API |

---

## 🔑 Key Capabilities & Workflows

### 1. 📦 Self-Service Transport Order Intake (`/orders`)
- Active or verified corporate partners can create an order at `/orders/create` with required pickup/delivery addresses and a future pickup date and time.
- Optional fields include vehicle preference, passenger count, pickup contact, receiver phone, and notes. Labels, inline validation, pending submission feedback, and Cancel are provided.
- Pickup time uses the time zone shown beside the form and is sent as an ISO UTC `scheduled_at`. Empty optional fields are omitted; company ownership comes from the login token.
- Successful creation navigates to `/orders`, confirms the order number, and reloads the company's paginated order list. Failed requests preserve the form; an uncertain network result directs users to check My Orders before retrying.

### 2. 🚖 Live Trip Tracking & 6-Digit Closing OTP (`/trips`)
- Monitor live trip statuses from dispatch to arrival.
- **6-Digit Closure OTP**: The portal generates and displays a secure 6-digit trip closure OTP. The partner hands this code to the driver upon delivery to authenticate completion.

### 3. 🧾 Itemized Expense Audits & Trip History
- Complete historical record of all completed dispatches.
- Itemized logs of tolls, fuel surcharges, and parking expenses incurred during execution.

### 4. 📄 Verified Monthly Invoices & Billing Statements (`/billing`)
- Corporate billing statements generated at month-end.
- **Two-Person Verification Safeguard**: Statements become available for download **only** after two distinct platform administrators have formally approved the audit.

### 5. 🏢 Company Profile & Preferences (`/profile`)
- Manage corporate contact person, official email, phone, and billing addresses.
- View assigned account revenue share parameters and billing terms.

---

## 📂 Folder & Feature Slice Structure

```text
b2b-portal/
├── public/                    # Static assets & brand icons
├── src/
│   ├── app/                   # App routes & root providers
│   │   ├── config.ts          # Route definitions & constants
│   │   └── routes.tsx         # BrowserRouter & ProtectedRoute guards
│   │
│   ├── assets/                # Branding logos & color variables
│   │   ├── logo/              # HireD logo assets
│   │   └── theme.css          # Design system color tokens matching Admin Portal
│   │
│   ├── components/            # Reusable UI component library
│   │   ├── common/            # Shared buttons, inputs, tables, badges
│   │   ├── layout/            # Responsive Navbar, Sidebar, PageContainer
│   │   └── ui/                # Core design primitives
│   │
│   ├── context/               # React Context Providers
│   │   ├── AuthContext.tsx    # Corporate user session & JWT management
│   │   └── ThemeContext.tsx   # Light/dark mode preference
│   │
│   ├── features/              # Feature Domain Slices
│   │   ├── auth/              # B2B client login & password recovery
│   │   ├── billing/           # Monthly corporate statements & invoices
│   │   ├── dashboard/         # Corporate partner overview KPIs & metrics
│   │   ├── drivers/           # Assigned driver profiles & vehicle data
│   │   ├── orders/            # Self-service order booking & tracking
│   │   ├── profile/           # Company profile & preferences
│   │   ├── reports/           # Logistics cost reports & analytics
│   │   └── trips/             # Live trip tracking & closing OTP access
│   │
│   ├── hooks/                 # Custom React hooks (useAuth, useTheme)
│   ├── services/              # Axios API clients & interceptors
│   │   ├── api.ts             # Central Axios instance with authorization headers
│   │   └── auth.ts            # Authentication & session services
│   │
│   └── utils/                 # Data formatters & validation helpers
│
├── package.json               # Dependencies & build scripts
├── tsconfig.json              # TypeScript compilation configuration
└── vite.config.ts             # Vite bundler & proxy configuration
```

---

## 🌐 API Integration & Endpoints Consumed

| Domain | Method | Endpoint | Description |
|---|---|---|---|
| **Auth** | `POST` | `/api/v1/auth/company/login` | Corporate partner account login |
| **Profile** | `GET` | `/api/v1/company/profile` | Retrieve authenticated company profile |
| **Profile** | `PATCH` | `/api/v1/company/profile` | Update contact person, phone, and address |
| **Orders** | `POST` | `/api/v1/company/orders` | Create transport order for the authenticated company |
| **Orders** | `GET` | `/api/v1/company/orders?page=1&limit=20` | List authenticated company's orders, newest first |
| **Trips** | `GET` | `/api/v1/trips` | Real-time status of ongoing dispatches |
| **Trips** | `GET` | `/api/v1/trips/:id` | View specific trip details & 6-digit closing OTP |
| **Billing** | `GET` | `/api/v1/invoices` | Access dual-verified monthly billing statements |

---

## 🧪 Automated Testing & Build Verification

```bash
# 1. Run unit & contract tests (Mocked API validation)
npm test

# 2. Run Playwright responsive & browser checks
npm run test:responsive

# Focused COM-201 / COM-202 browser checks (mocked API)
npm run test:orders

# 3. Check code style with Oxlint
npm run lint

# 4. Compile TypeScript & create production bundle
npm run build
```
Production assets are output to `dist/`, ready to be deployed to any modern web hosting CDN (Vercel, Netlify, CloudFront).
