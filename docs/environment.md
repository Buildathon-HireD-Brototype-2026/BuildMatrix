# 🔐 HireD Environment Configuration & Secrets Management

HireD employs a dual-strategy configuration architecture:
1. **Infisical Centralized Secret Management** for zero-leakage vault-driven secrets injection.
2. **Local `.env` Configuration** for fast, offline, zero-dependency development.

---

## 📑 Table of Contents

- [1. Infisical Project Mapping & Scopes](#1-infisical-project-mapping--scopes)
- [2. CLI Execution Instructions](#2-cli-execution-instructions)
- [3. Comprehensive Environment Variables Reference](#3-comprehensive-environment-variables-reference)
  - [3.1 Backend API Server (`backend/.env`)](#31-backend-api-server-backendenv)
  - [3.2 Admin Control Web Portal (`admin-portal/.env`)](#32-admin-control-web-portal-admin-portalenv)
  - [3.3 B2B Corporate Partner Portal (`b2b-portal/.env`)](#33-b2b-corporate-partner-portal-b2b-portalenv)
  - [3.4 Driver Cross-Platform Mobile Application (`driver-app/.env`)](#34-driver-cross-platform-mobile-application-driver-appenv)
- [4. Security Safeguards & Best Practices](#4-security-safeguards--best-practices)
- [5. Related Documentation](#5-related-documentation)

---

## 1. Infisical Project Mapping & Scopes

The repository maps to Infisical through `.infisical.json` files located at the root, `backend/`, and `driver-app/`:
- **Workspace ID**: `b289696d-a97c-4a5a-8a52-f9f41ab4929c`

### Environment Scope Definitions

| Environment Scope | Target Workspaces | Primary Variables Managed |
|---|---|---|
| `dev` | `backend/` | PostgreSQL `DATABASE_URL`, JWT signing secrets, Cloudflare R2 credentials, SMTP credentials, Google Maps API key. |
| `front` | `admin-portal/`, `b2b-portal/`, `driver-app/` | `VITE_API_BASE_URL`, `EXPO_PUBLIC_API_BASE_URL`, runtime application environment mode flags. |
| `prod` | Staging / Production Clusters | Production database pool credentials, production R2 storage bucket, production transactional mailers. |

---

## 2. CLI Execution Instructions

### Windows PowerShell

On Windows, Infisical installs with a `.cmd` batch wrapper. To ensure reliable command execution in PowerShell, invoke via `cmd /c`:

```powershell
# 1. Backend API Server (dev scope)
cd backend
cmd /c "infisical.cmd run --env=dev -- npm run start:dev"

# 2. Admin Portal (front scope)
cd admin-portal
cmd /c "infisical.cmd run --env=front -- npm run dev"

# 3. B2B Corporate Portal (front scope)
cd b2b-portal
cmd /c "infisical.cmd run --env=front -- npm run dev"

# 4. Driver Mobile Application (front scope)
cd driver-app
cmd /c "infisical.cmd run --env=front -- npm run web"
```

### Linux & macOS

```bash
# Backend
cd backend && infisical run --env=dev -- npm run start:dev

# Admin Portal
cd admin-portal && infisical run --env=front -- npm run dev

# B2B Corporate Portal
cd b2b-portal && infisical run --env=front -- npm run dev

# Driver App
cd driver-app && infisical run --env=front -- npm run web
```

---

## 3. Comprehensive Environment Variables Reference

### 3.1 Backend API Server (`backend/.env`)

#### Required Variables
These variables must be configured for the backend to run and authenticate users:

| Variable | Example Value | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/BuildMatrix_hired_db` | Relational PostgreSQL connection string with SSL parameters if remote. |
| `JWT_ACCESS_SECRET` | `your_jwt_access_secret_min_32_chars_long` | High-entropy secret key for signing short-lived JWT access tokens. |
| `JWT_REFRESH_SECRET` | `your_jwt_refresh_secret_min_32_chars_long` | High-entropy secret key for signing rotatable JWT refresh tokens. |

#### Optional / Non-Required Variables (With Defaults / Fallbacks)
These variables have pre-configured fallbacks in code or activate optional integrations:

| Variable | Default / Example Value | Description |
|---|---|---|
| `PORT` | `5000` | HTTP listening port for the NestJS API server. |
| `NODE_ENV` | `development` | Active runtime environment (`development`, `production`, `test`). |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Lifetime of JWT access tokens. |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Lifetime of rotatable refresh tokens before requiring re-login. |
| `MAX_FILE_SIZE` | `5242880` (5MB) | Maximum allowable payload size for file uploads in bytes. |
| `UPLOAD_DIR` | `uploads/driver-documents` | Local filesystem directory used for document fallback storage. |
| `SMTP_HOST` | `smtp.gmail.com` | SMTP host for sending verification OTPs and invoice alerts. |
| `SMTP_PORT` | `587` | SMTP communication port. |
| `SMTP_USER` | `your_email@gmail.com` | Authenticated SMTP username or mailbox address. |
| `SMTP_PASS` | `your_app_password` | SMTP mailbox password or application-specific password. |
| `SMTP_FROM` | `"HireD Support <noreply@hired.com>"` | Default `From` header value on outgoing system emails. |
| `R2_ACCOUNT_ID` | `your_cloudflare_account_id` | Cloudflare R2 Account ID for S3-compatible document storage. |
| `R2_ACCESS_KEY_ID` | `your_r2_access_key_id` | Cloudflare R2 API access key. |
| `R2_SECRET_ACCESS_KEY` | `your_r2_secret_access_key` | Cloudflare R2 API secret key. |
| `R2_BUCKET_NAME` | `hired-documents` | Cloudflare R2 private bucket name for KYC dossiers and trip selfies. |
| `GOOGLE_MAPS_API_KEY` | `AIza...` | Google Places API key (kept strictly backend-side for address autocomplete proxy). |

---

### 3.2 Admin Control Web Portal (`admin-portal/.env`)

#### Required Variables
| Variable | Example Value | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | Base URL of the HireD REST API consumed by the Admin dashboard. |

#### Optional / Non-Required Variables
| Variable | Default Value | Description |
|---|---|---|
| `VITE_APP_ENV` | `development` | Portal runtime environment identifier (`development`, `staging`, `production`). |
| `VITE_API_URL` | `http://localhost:5000/api/v1` | Legacy fallback route alias for HTTP client. |

---

### 3.3 B2B Corporate Partner Portal (`b2b-portal/.env`)

#### Required Variables
| Variable | Example Value | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | Base URL of the HireD REST API consumed by the enterprise client portal. |

#### Optional / Non-Required Variables
| Variable | Default Value | Description |
|---|---|---|
| `VITE_APP_ENV` | `development` | Portal runtime environment identifier. |

> [!NOTE]
> **No Google Maps API Key in Frontend**: The B2B Portal intentionally omits frontend Google Maps keys. Address autocomplete queries the backend proxy endpoint (`GET /api/v1/geo/places/autocomplete`), preventing client-side key theft.

---

### 3.4 Driver Cross-Platform Mobile Application (`driver-app/.env`)

#### Required Variables
| Variable | Example Value | Description |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | `http://localhost:5000/api/v1` | Base URL of the backend API accessible to the Expo mobile app runtime. |

#### Optional / Non-Required Variables
| Variable | Default Value | Description |
|---|---|---|
| `EXPO_PUBLIC_APP_ENV` | `development` | Mobile application runtime environment identifier. |

> [!IMPORTANT]
> **Physical Mobile Wi-Fi Networking**: When testing the Driver App on a physical smartphone using Expo Go, replace `localhost` with your host computer's local Wi-Fi LAN IP address (e.g. `http://192.168.1.105:5000/api/v1`).

---

## 4. Security Safeguards & Best Practices

1. **Zero Secrets in Git**: All `.env` files are strictly excluded from version control via `.gitignore`. Only sanitized `.env.example` templates may be committed.
2. **Encrypted Token Rotation**: Refresh tokens are cryptographically hashed using **SHA-256** before database storage, preventing token replay attacks if database read access is compromised.
3. **Private Object Storage**: Cloudflare R2 buckets are private. Clients upload and view documents exclusively through short-lived presigned URLs (15-minute expiration).
4. **Google Maps Proxying**: Google Maps API credentials are never bundled into frontend JavaScript bundles or mobile APKs. All address lookups route through the backend `GeoService`.

---

## 5. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and quick-start instructions.
- 📖 **[Installation Guide](installation.md)**: Detailed step-by-step setup walkthrough.
- 📖 **[Backend Server Documentation](../backend/README.md)**: Architecture, migrations, and module details.
- 📖 **[Security Guidelines](security.md)**: Cryptographic and data protection standards.
