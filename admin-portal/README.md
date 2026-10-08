# 🏢 HireD TMS - Admin Web Portal

The **HireD Admin Portal** is an enterprise operational control center and financial administration dashboard for dispatch managers and corporate administrators.

Built with **React 19**, **Vite**, **TypeScript**, and **TailwindCSS**.

---

## ⚡ Quick Start

```bash
# 1. Navigate to admin portal
cd admin-portal

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev

# 4. Build for production
npm run build

# 5. Run linter
npm run lint
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser.

---

## 📂 Project & Folder Structure

The application adopts a feature-sliced modular architecture designed for maintainability and scalability:

```text
admin-portal/
├── public/                    # Static assets & favicon
├── src/
│   ├── app/                   # Root application setup & routing
│   │   ├── routes.tsx         # Route definitions & protected route guards
│   │   └── App.tsx            # Main application wrapper with providers
│   │
│   ├── assets/                # Visual branding & asset store
│   │   ├── icons/             # Custom SVG icons
│   │   ├── images/            # Graphic assets & illustrations
│   │   ├── logo/              # HireD official brand logos
│   │   └── theme.css          # Design system color tokens & typography
│   │
│   ├── components/            # Reusable UI component library
│   │   ├── common/            # Atomic and molecular components
│   │   │   ├── Badge/         # Status badges & pills
│   │   │   ├── Button/        # Standard & inverse primary buttons
│   │   │   ├── DataTable/     # Paginated and sortable table components
│   │   │   ├── EmptyState/    # Placeholder states for empty data views
│   │   │   ├── Input/         # Form inputs with validation feedback
│   │   │   ├── Loader/        # Spinners & skeleton loaders
│   │   │   └── Modal/         # Accessible modal dialogs
│   │   ├── layout/            # Application chrome
│   │   │   ├── AdminLayout/   # Top-level shell with sidebar & navbar
│   │   │   ├── Navbar/        # Header bar, theme switcher & profile dropdown
│   │   │   ├── PageContainer/ # Consistent responsive page wrapper
│   │   │   └── Sidebar/       # Hierarchical navigation menu
│   │   └── ui/                # Core design primitives
│   │
│   ├── features/              # Feature Domain Modules
│   │   ├── auth/              # Admin login, sessions & token management
│   │   ├── companies/         # B2B company directory & revenue split settings
│   │   ├── dashboard/         # Executive overview KPIs, charts & quick dispatches
│   │   ├── drivers/           # Driver directory, onboarding & document approvals
│   │   ├── expenses/          # Fleet operational expense audits & approvals
│   │   ├── invoices/          # Monthly billing & dual-admin verification workflow
│   │   ├── orders/            # Orders inbox, phone bookings, driver assignment
│   │   ├── payroll/           # Automatic trip payout ledger & settlements
│   │   ├── reports/           # Analytics dashboards & file export logs
│   │   ├── trips/             # Live trip monitor & dynamic driver reassignment
│   │   ├── users/             # Internal admin user accounts & RBAC roles
│   │   └── wallet/            # Driver digital balances & ledger audits
│   │
│   ├── hooks/                 # Custom React hooks (useAuth, useTheme, etc.)
│   ├── services/              # API clients & Axios interceptors
│   ├── styles/                # Global CSS & Tailwind utilities
│   ├── types/                 # Shared TypeScript interfaces & types
│   └── utils/                 # Formatters (currency, dates, phone numbers)
│
├── index.html                 # HTML entry point
├── package.json               # Dependencies & scripts
├── tsconfig.json              # TypeScript compilation config
└── vite.config.ts             # Vite bundler & proxy configuration
```

---

## 🔑 Key Features

- **Orders Inbox & Dispatching**: Accept incoming B2B orders, convert them into trips, and assign/reassign drivers dynamically at any time.
- **Two-Person Invoice Verification**: Dual-admin sign-off (Admin 1 + Admin 2) required to authorize and publish monthly B2B corporate billing statements.
- **Dynamic Revenue Split**: Configure custom partner splits (`driver_share_percent` vs `company_share_percent`) per enterprise client.
- **Driver Compliance Auditing**: Review uploaded driving licenses, identity proofs, and background documents with instant status toggling.
- **Live Trip Monitor**: Real-time tracking of active dispatches, start/closure selfies, and OTP verification logs.
