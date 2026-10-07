# HireD Company Portal

Standalone React / TypeScript portal. The admin portal is unchanged. `src/assets/theme.css` copies its exact dark and light color tokens, typography, and Tailwind mappings. The company login, forgot-password, reset-password, and welcome screens automatically follow the device's system theme using `prefers-color-scheme`, including live changes. Signed-in users can override the system theme from the profile menu; that choice is saved in the browser and takes precedence over the device setting. Primary buttons use the admin portal's indigo `inverse-primary` background and white text in both modes.

## Run

```sh
cd b2b-portal
npm install
npm run dev
```

Open http://localhost:5174. Start the existing backend on port 5000 with its database configured. Vite proxies `/api` to that backend. For deployment set `VITE_API_BASE_URL` to the backend URL including `/api/v1`, or configure a same-origin `/api` reverse proxy. Configure SPA fallback to `index.html` for page refreshes. Environment values are compiled into the frontend and must not contain secrets.

```sh
npm run build
npm run lint
npm test
```

## Responsive layout checks

The authentication screens use fluid card spacing, safe-area padding, scrollable document height, 16px input text, and touch targets of at least 44px for links and password visibility controls. The layout supports narrow screens and short landscape/keyboard viewports without hiding form content.

```sh
npx playwright install chromium
npm run test:responsive
```

Alternatively, set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Google Chrome. The suite starts an isolated Vite server on port 5184 and mocks authentication requests; it does not contact the backend or send password recovery emails. It checks 10 viewport sizes (320px through 2560px wide) in both system themes, long content, loading/success states, live theme changes, and enlarged text. These are browser simulations; native mobile keyboards, device safe areas, and Safari/Firefox still need device/browser testing. Screenshots and failure traces are saved under the ignored `test-results/` folder.

## Authentication

- `/login`: registered email (including Gmail) and password, not Google OAuth.
- Axios sends `POST /api/v1/company/login` with `{ "email": "company@gmail.com", "password": "..." }`.
- Expects the existing backend envelope `{ success: true, message, data: { accessToken, refreshToken, user } }`.
- Authenticated requests use `Authorization: Bearer <accessToken>`. Tokens stay in memory and are cleared on successful logout. Reloading requires signing in again; persistent sessions and automatic refresh are not included.
- `/` is the protected Company Dashboard, with a navbar and responsive sidebar containing only Dashboard, Orders, Trips, and Billing. Sidebar groups expand to show their links, and the current page's group opens automatically. The dashboard links to the requested sections. Other navigation destinations currently show titled placeholders; domain forms, tables, reports, billing workflows, and their API calls are not implemented.
- Sign out calls the existing `POST /api/v1/company/logout` route, which revokes all refresh sessions for that user.

## Frontend validation and password recovery

Zod schemas live in `src/features/auth/auth.schema.ts`. The forms show accessible field errors, focus the first invalid input, and block invalid submissions. Services validate again before calling Axios. Emails and verification codes are trimmed; passwords are preserved exactly.

- Login keeps the existing backend minimum of six password characters.
- `/forgot-password` accepts a valid registered email and calls the recovery endpoint. Only a successful backend response shows the generic check-inbox message and a link to the reset form. Users can request another email.
- `/reset-password` accepts email, either a six-digit OTP or an opaque reset token, a new password of 8–100 characters, and an exactly matching confirmation. Whitespace-only new passwords are rejected. This new-password policy must also be enforced by the backend.
- Emailed links can use `/reset-password?token=URL_ENCODED_TOKEN&email=URL_ENCODED_EMAIL`. Token and email are captured into form memory and removed from the current URL via history replacement. A page reload after capture requires re-entering the code/token or reopening the emailed link. No token or password is placed in local/session storage. Referrers are disabled to prevent the reset-link query from being forwarded to other origins.
- Successful resets clear the form's password/code values and offer a link to sign in with the new password. Invalid/expired codes, network failures, and backend errors remain errors, with a link to request new instructions.

## Recovery API contract / backend handoff

Both frontend actions are enabled. The route paths come from the task specification, but **neither recovery route exists in the checked-in backend yet**. Email delivery and actual password changes require backend implementation; frontend tests mock responses and do not send email or alter accounts.

The request fields below are the explicit frontend contract, pending confirmation/implementation by the backend team:

```jsonc
// POST /api/v1/company/forgot-password
{ "email": "company@gmail.com" }

// POST /api/v1/company/reset-password (OTP)
{ "email": "company@gmail.com", "otp": "012345", "newPassword": "New-password-123", "confirmPassword": "New-password-123" }

// POST /api/v1/company/reset-password (token)
{ "email": "company@gmail.com", "token": "opaque-reset-token", "newPassword": "New-password-123", "confirmPassword": "New-password-123" }
```

Exactly one of `otp` or `token` is sent; frontend-only `verificationMethod` and `verificationCode` fields are not sent. Expected success is `{ "success": true, "message": "...", "data": null }`; errors follow the existing `{ "success": false, "error": { "code": "...", "message": "..." } }` envelope. Update `src/services/auth.ts` and its contract tests if backend field names differ.

The backend must verify codes/tokens against the account, expiry, and single-use state, enforce password policy, rate-limit recovery, hash passwords, and revoke existing sessions after a reset. Forgot-password responses should not reveal whether an account exists. The old `VITE_PASSWORD_RECOVERY_ENABLED` flag is no longer used.

## 📂 Project & Folder Structure

```text
b2b-portal/
├── public/                    # Static public assets
├── src/
│   ├── app/                   # App routing & root providers
│   ├── assets/                # Styling tokens & branding logos
│   │   ├── logo/              # HireD official brand logos
│   │   └── theme.css          # Color tokens matching Admin Portal
│   │
│   ├── components/            # Reusable UI component library
│   │   ├── common/            # Shared buttons, inputs, tables, badges
│   │   ├── layout/            # Navbar, responsive Sidebar, PageContainer
│   │   └── ui/                # Atomic UI primitives
│   │
│   ├── context/               # React Contexts (AuthContext, ThemeContext)
│   │
│   ├── features/              # Feature Domain Modules
│   │   ├── auth/              # B2B client authentication, password recovery
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   └── services/
│   │   ├── billing/           # Monthly corporate statements & invoices
│   │   ├── dashboard/         # Corporate partner overview KPIs & metrics
│   │   ├── drivers/           # Assigned driver profiles & vehicle data
│   │   ├── orders/            # Self-service order booking & tracking
│   │   ├── profile/           # Company profile & preferences
│   │   ├── reports/           # Logistics cost reports & analytics
│   │   └── trips/             # Live trip tracking & closing OTP access
│   │
│   ├── hooks/                 # Custom React hooks (useAuth, useTheme)
│   ├── pages/                 # Route destination views
│   ├── services/              # API clients & Axios interceptors
│   ├── types/                 # Shared TypeScript interfaces
│   └── utils/                 # Formatting & helper utilities
│
├── index.html                 # HTML entry point
├── package.json               # Dependencies & build scripts
├── tsconfig.json              # TypeScript compilation config
└── vite.config.ts             # Vite bundler & backend proxy config
```
