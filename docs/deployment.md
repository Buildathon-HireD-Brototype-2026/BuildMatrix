# 🚀 HireD Production Deployment Architecture & Operations Guide

This document defines the production cloud topology, containerization strategy, CI/CD pipeline, and deployment procedures for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Production Topology & Cloud Architecture](#1-production-topology--cloud-architecture)
- [2. Service Hosting & Infrastructure Specifications](#2-service-hosting--infrastructure-specifications)
  - [2.1 Backend Modular Monolith API Server](#21-backend-modular-monolith-api-server)
  - [2.2 PostgreSQL Database (Neon Serverless)](#22-postgresql-database-neon-serverless)
  - [2.3 Private Object Storage (Cloudflare R2)](#23-private-object-storage-cloudflare-r2)
  - [2.4 Web Frontends (Admin & B2B Portals)](#24-web-frontends-admin--b2b-portals)
  - [2.5 Mobile Runtime & Cloud Builds (Expo EAS)](#25-mobile-runtime--cloud-builds-expo-eas)
- [3. Production Build & Compilation Commands](#3-production-build--compilation-commands)
- [4. Containerization & Dockerfile Blueprint](#4-containerization--dockerfile-blueprint)
- [5. Pre-Deployment Release Verification Checklist](#5-pre-deployment-release-verification-checklist)
- [6. Related Documentation](#6-related-documentation)

---

## 1. Production Topology & Cloud Architecture

```mermaid
flowchart TD
    subgraph Client Surfaces
        AdminClient["Admin Web Portal<br/>(Dispatch & Compliance Officers)"]
        B2BClient["B2B Enterprise Portal<br/>(Corporate Shipping Partners)"]
        DriverClient["Driver Mobile App<br/>(Android APK / iOS IPA / PWA)"]
    end

    subgraph CDN & Edge Layer
        CF["Cloudflare Edge Network / Reverse Proxy<br/>- TLS 1.3 Termination<br/>- DDoS Protection & Rate Limiting"]
    end

    subgraph Hosting Infrastructure
        AdminSPA["Vercel / Cloudflare Pages<br/>Admin Control Portal (React 19)"]
        B2BSPA["Vercel / Cloudflare Pages<br/>B2B Corporate Portal (React 19)"]
        BackendAPI["AWS ECS / Railway / Render Container<br/>NestJS Modular Monolith API (Port 5000)<br/>Node.js 20 LTS Runtime"]
    end

    subgraph Data & Persistence Layer
        NeonDB[("Neon Serverless PostgreSQL 16<br/>- PgBouncer Connection Pooling<br/>- 16 Relational Schema Migrations<br/>- Strict Foreign Key Cascades")]
        R2Storage[("Cloudflare R2 Object Storage<br/>- Zero-Egress Cost S3 Storage<br/>- Driver KYC Dossiers & Selfies<br/>- Short-Lived Presigned URLs")]
        InfisicalVault[("Infisical Enterprise Vault<br/>- Centralized Secrets & Keys<br/>- Zero Hardcoded Credentials")]
    end

    AdminClient -->|HTTPS| AdminSPA
    B2BClient -->|HTTPS| B2BSPA
    DriverClient -->|HTTPS / Expo Push| BackendAPI

    AdminSPA -->|REST API / Bearer JWT| CF
    B2BSPA -->|REST API / Bearer JWT| CF
    CF -->|Reverse Proxy /port 5000| BackendAPI

    BackendAPI -->|PostgreSQL Wire (SSL)| NeonDB
    BackendAPI -->|AWS S3 SDK (Presigned)| R2Storage
    BackendAPI -.->|Runtime Secrets Injection| InfisicalVault
```

---

## 2. Service Hosting & Infrastructure Specifications

### 2.1 Backend Modular Monolith API Server
- **Runtime**: Node.js `20.x` LTS.
- **Framework**: NestJS 10 with fast modular dependency injection.
- **Hosting Targets**: Docker container deployed to Railway, Render, or AWS ECS.
- **Port**: Bound to internal port `5000` (exposed publicly via reverse proxy over HTTPS port 443 with TLS 1.3).
- **Process Manager**: Docker containerized Node process: `node dist/main.js`.
- **Scaling Policy**: Horizontal container scaling behind an application load balancer with stateless JWT verification.

### 2.2 PostgreSQL Database (Neon Serverless)
- **Engine**: PostgreSQL 16.
- **Architecture**: Serverless computing with automated compute autoscaling and branch-based staging environments.
- **Connection Pooling**: Neon PgBouncer connection pooler active (`pool_mode=transaction`, default pool size 20 per app container).
- **SSL Enforcement**: Mandatory `sslmode=require` with TLS certificate validation.

### 2.3 Private Object Storage (Cloudflare R2)
- **Architecture**: Private, zero-egress S3-compatible cloud storage.
- **Bucket Configuration**: `hired-documents`.
- **Security Posture**: Direct public URL access is permanently disabled. Driver KYC identity proofs, driving licenses, and trip selfies are accessed solely via short-lived AWS SDK presigned URLs (15-minute TTL).

### 2.4 Web Frontends (Admin & B2B Portals)
- **Platform**: Vercel or Cloudflare Pages.
- **Build Output**: Static Single-Page Applications (SPAs) compiled to `dist/`.
- **Routing**: Single-page rewrite rules configured to route all paths to `/index.html`.
- **Environment**: Public variables embedded at build time (`VITE_API_BASE_URL`).

### 2.5 Mobile Runtime & Cloud Builds (Expo EAS)
- **Tooling**: Expo Application Services (EAS Build & Submit).
- **Distribution Profiles**:
  - `preview`: Internal testing builds (Android APK, iOS Simulator).
  - `production`: Google Play Store AAB and Apple App Store IPA packages.
  - `web`: Progressive Web App (PWA) static deployment.

---

## 3. Production Build & Compilation Commands

Execute production builds across all 4 monorepo packages:

```bash
# 1. Backend NestJS Production Compilation
cd backend
npm run build
# Outputs compiled JavaScript to backend/dist/

# 2. Admin Portal Production Bundle
cd ../admin-portal
npm run build
# Outputs optimized static bundle to admin-portal/dist/

# 3. B2B Corporate Portal Production Bundle
cd ../b2b-portal
npm run build
# Outputs optimized static bundle to b2b-portal/dist/

# 4. Driver App Production Build via EAS Cloud
cd ../driver-app
npx eas-cli build --platform all --profile production
```

---

## 4. Containerization & Dockerfile Blueprint

### Production Backend `Dockerfile`

```dockerfile
# Stage 1: Build & Dependencies
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
RUN npm prune --production

# Stage 2: Production Minimal Runtime
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5000

# Non-root secure user
USER node

COPY --chown=node:node --from=builder /app/package*.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/src/shared/database/migrations ./dist/shared/database/migrations

EXPOSE 5000
CMD ["node", "dist/main.js"]
```

---

## 5. Pre-Deployment Release Verification Checklist

Prior to promoting any release to production:

- [ ] **Database Migrations Applied**: Verify that all 16 SQL migration scripts (`001` through `016`) are executed against the production database:
  ```bash
  npm run db:migrate
  ```
- [ ] **Automated Test Validation**: All 14 backend test suites and 197 tests pass with zero failures:
  ```bash
  npm test
  ```
- [ ] **Secret Injection Verified**: Production database URLs, JWT signing secrets, Cloudflare R2 tokens, and SMTP credentials injected through Infisical (`--env=prod`).
- [ ] **CORS Origin Whitelist**: Verify that `backend` CORS configuration permits only approved production portal domains.
- [ ] **Health Endpoint OK**: Confirm `GET https://hired-be.sidhartht.online/api/v1/health` returns status `ok`.
- [ ] **Interactive Swagger Disabled or Protected**: In production, Swagger docs (`/api/docs`) are disabled or restricted behind administrative authentication.

---

## 6. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem architecture and quick-start instructions.
- 📖 **[Installation Guide](installation.md)**: Local developer setup instructions.
- 📖 **[Environment Documentation](environment.md)**: Centralized secrets and environment variables.
- 📖 **[Database Documentation](database.md)**: Complete database schema and migration reference.
