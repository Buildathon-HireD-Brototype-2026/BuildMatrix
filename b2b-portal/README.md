# Company portal

Run `npm ci` and `npm run dev` to open the company portal on port 5174. API requests default to `/api/v1`; Vite proxies `/api` to `http://localhost:5000`. Set `VITE_API_BASE_URL` to override the API base URL.

After company login, open the account menu and choose **Company Profile** (`/profile`). The page reads the authenticated company's profile with `GET /api/v1/company/profile`. Company name, contact person, phone, and address can be edited with `PATCH` to the same endpoint. Email and status remain read-only because the existing update repository does not persist them. Previously populated contact fields cannot be cleared because the backend preserves their old values for empty input.

The page includes loading, empty and error states, retry, validated editing, cancel, save feedback, and responsive light/dark layouts. Requests use the existing in-memory bearer session; no company ID is accepted from the URL or sent in the update payload. The page requires a partner account with a valid company ID and rejects responses for any other company.

## Company documents (COM-007)

The account menu also provides **Company Documents** (`/documents`). This authenticated page currently explains that document access and uploads are unavailable. It does not claim that the company has no submitted documents, display illustrative documents as real data, or offer an upload/download action without a supported API.

The existing backend only implements driver-owned documents at `GET/POST /api/v1/drivers/:id/documents`. These use a driver ID and accept document URL metadata with `license` or `identity` types. They are not a company-document API and are not called by this page. No company-owned document model, file upload limits, or authorized private download endpoint exists in this repository.

Before the document workflow can be connected, the team must confirm:

- The company-document endpoints and authenticated ownership rules for listing, upload, viewing/downloading, and any resubmission workflow.
- Supported company document types, file MIME types/extensions, maximum sizes, and how files are transferred.
- The response fields and actual verification statuses, including rejection reasons and expiry dates when supported.
- How private file access is authorized, such as authenticated downloads or short-lived signed URLs.

| Requirement | Current status |
| --- | --- |
| COM-006: profile navigation, API display/editing, UI states, responsive layout | Implemented using the existing API client and authentication context |
| COM-006: backend ownership enforcement | Existing backend limitation described below; frontend checks alone cannot satisfy this criterion |
| COM-007: accessible Company Documents page | Implemented with an accurate unavailable state |
| COM-007: list, upload, verification status, private view/download, ownership | Pending a confirmed company-document API and document requirements |

## Existing API security limitation

No backend files were changed. The existing profile controller uses `req.user?.company_id || 1` and only a JWT guard. The frontend blocks missing company IDs and non-partner accounts, but it cannot enforce server-side authorization against direct API callers. Fully enforcing tenant isolation requires a separate backend change to remove that fallback and require a company role and company ID.

## Verification

- `npm run build` — TypeScript and production build.
- `npm run lint` — frontend lint.
- `npm test` — auth and company profile validation/service contracts using mocked Axios adapters.
- `npm run test:responsive` — browser integration and responsive checks with mocked APIs. Install the Playwright Chromium browser first if unavailable (`npx playwright install chromium`), or set `PLAYWRIGHT_CHANNEL` to an installed browser channel.

## Frontend validation and password recovery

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
