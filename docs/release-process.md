# 🚀 HireD Release & Deployment Process

This document defines the release lifecycle, versioning guidelines, pre-release verification gates, deployment protocols, and rollback procedures for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Release Philosophy & Versioning](#1-release-philosophy--versioning)
- [2. Pre-Release Verification Gates](#2-pre-release-verification-gates)
- [3. Release Preparation Checklist](#3-release-preparation-checklist)
- [4. Deployment Protocol](#4-deployment-protocol)
- [5. Post-Deployment Smoke Verification](#5-post-deployment-smoke-verification)
- [6. Rollback Procedures](#6-rollback-procedures)
- [7. Related Documentation](#7-related-documentation)

---

## 1. Release Philosophy & Versioning

HireD follows [Semantic Versioning (SemVer)](https://semver.org/):

```text
vMAJOR.MINOR.PATCH
```

- **MAJOR**: Incompatible architectural or breaking API changes.
- **MINOR**: Backward-compatible new features adhering to PRD specifications.
- **PATCH**: Backward-compatible bug fixes, security patches, or documentation updates.

### Current Milestone

- **Phase 1 Release Target**: `v1.0.0` (Production readiness of Phase 1 core transport workflow).

---

## 2. Pre-Release Verification Gates

A release candidate must pass all five verification gates before it can be merged into `main` and tagged:

```mermaid
flowchart LR
    Gate1["1. Backend Tests<br/>(41 suites / 547 tests)"] --> Gate2["2. Admin Portal Build<br/>& Test Suite"]
    Gate2 --> Gate3["3. B2B Portal Build<br/>& Test Suite"]
    Gate3 --> Gate4["4. Driver App<br/>Typecheck & Tests"]
    Gate4 --> Gate5["5. Swagger Spec<br/>(0 untagged routes)"]
    Gate5 --> Ready(["Release Approved"])
```

### Execution Commands

```bash
# 1. Backend: TypeScript build & full test suite
npm --prefix backend run build
npm --prefix backend test

# 2. Admin Portal: Production bundle & unit tests
npm --prefix admin-portal run build
npm --prefix admin-portal run test

# 3. B2B Portal: Production bundle & unit tests
npm --prefix b2b-portal run build
npm --prefix b2b-portal run test

# 4. Driver App: TypeScript typecheck & unit tests
node driver-app/node_modules/typescript/bin/tsc -p driver-app/tsconfig.json --noEmit
npm --prefix driver-app run test
```

---

## 3. Release Preparation Checklist

Before initiating deployment:

- [ ] All 16 database migrations (`001` through `016`) execute sequentially on a fresh PostgreSQL instance without errors.
- [ ] No hardcoded route strings exist in controllers (verified via canonical `*.routes.ts` constants).
- [ ] Swagger API spec contains **0 untagged operations** and **0 missing summaries** at `/api/docs`.
- [ ] No references to the out-of-scope `manager` role remain in the codebase.
- [ ] Infisical secrets or production `.env` files are verified and present in target hosting environments.
- [ ] Git working tree is completely clean and all changes are pushed to `dev`.

---

## 4. Deployment Protocol

### Step 1: Create Release PR
Create a PR from `dev` to `main` titled `Release v1.0.0: Phase 1 Production Readiness`.

### Step 2: Database Schema Migration
Prior to deploying updated application code, apply outstanding database migrations against the production database:
```bash
cd backend
npm run db:migrate
```

### Step 3: Backend Deployment
Deploy the NestJS backend to production container/host:
```bash
npm run build
npm run start:prod
```

### Step 4: Frontend Static Deployments
1. **Admin Portal**: Deploy `dist/` from `npm run build` to hosting bucket / CDN.
2. **B2B Portal**: Deploy `dist/` from `npm run build` to hosting bucket / CDN.
3. **Driver App**: Build production Android (`.apk` / `.aab`) and iOS (`.ipa`) binaries using Expo EAS:
   ```bash
   cd driver-app
   npx eas build --platform all --profile production
   ```

### Step 5: Git Tagging
Once deployed and verified:
```bash
git tag -a v1.0.0 -m "Release v1.0.0: HireD Phase 1 Production Release"
git push origin v1.0.0
```

---

## 5. Post-Deployment Smoke Verification

Immediately following deployment, perform smoke validation:

1. **Backend Health Check**:
   ```bash
   curl -s -f https://<API_HOST>/api/v1/health | grep '"status":"ok"'
   ```
2. **Interactive Swagger Docs**: Verify documentation renders at `https://<API_HOST>/api/docs`.
3. **Admin Portal Login**: Verify administrator session creation and dashboard metric loads.
4. **B2B Portal Login**: Verify company partner session and pending order lists.
5. **Driver Mobile App**: Verify driver login, duty status toggle, and active trip loading.

---

## 6. Rollback Procedures

If an unexpected blocking issue or regression occurs in production:

1. **Traffic Reversion**: Point load balancer / CDN DNS to previous stable build artifact.
2. **Backend Rollback**: Re-deploy previous stable container image or tag.
3. **Database Migration Safety**: Schema migrations in HireD are strictly additive and backward-compatible (new columns allow NULL or safe defaults), allowing immediate backend code rollbacks without requiring destructive schema downgrades.
4. **Incident Post-Mortem**: Document root cause, affected user scope, and corrective actions in `docs/known-issues.md`.

---

## 7. Related Documentation

- 📖 [Deployment Guide](deployment.md)
- 📖 [Testing Guide](testing.md)
- 📖 [Database Documentation](database.md)
- 📖 [Known Issues & Resolution](known-issues.md)
