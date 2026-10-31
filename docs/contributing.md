# 🤝 Contributing to HireD TMS

Thank you for contributing to the **HireD Transportation Management System (TMS)**. This guide outlines our branching strategy, commit conventions, pull request process, code review standards, and quality verification checklist to ensure clean, consistent code and Git history.

---

## 📑 Table of Contents

- [1. Branching Strategy](#1-branching-strategy)
- [2. Commit Conventions](#2-commit-conventions)
- [3. Development & Verification Workflow](#3-development--verification-workflow)
- [4. Pull Request Standards](#4-pull-request-standards)
- [5. Code Review & Approval Rules](#5-code-review--approval-rules)
- [6. Contribution Quality Checklist](#6-contribution-quality-checklist)
- [7. Related Documentation](#7-related-documentation)

---

## 1. Branching Strategy

HireD follows a structured feature-branch workflow rooted in the team's shared development branch:

```text
main (Protected, production-ready releases)
  ▲
  │ (Release PRs & Tagged Versions)
dev (Protected, primary integration branch)
  ▲
  ├── <issue-number>-<type><scope>-<slug> (Issue resolution branches from GitHub Issues)
  ├── feature/<slug>                       (Standalone new features and enhancements)
  ├── fix/<slug>                           (Standalone bug fixes and hotfixes)
  ├── refactor/<slug>                      (Code quality, cleanup, and structural improvements)
  └── docs/<slug>                          (Documentation updates and guides)
```

### Branch Naming Conventions

Always branch from the latest `dev` branch:

#### A. Issue-Driven Branches (Recommended for Issue Solving)
When resolving tracked GitHub issues or bug tickets, branch names start with the issue number to automatically link PRs, commits, and discussion threads:

```bash
git checkout dev
git pull origin dev
git checkout -b <issue-number>-<type><scope>-<short-descriptive-slug>
```

**Real Examples from Active Repository Workflow:**
- `54-feature-add-driver-reassignment-and-trip-amount-editing-in-admin-portal`
- `59-fixorders-add-missing-source-field-in-orders-schema-and-apis-to-track-portal-vs-admin-bookings`
- `60-fixtrips-enforce-expense-logging-validation-before-trip-closure-via-otp`
- `76-featb2b-portal-add-payment-completion-submission-and-proof-receipt-upload-on-invoice-details-page`
- `95-fixadmin-portal-remove-no-preference-vehicle-type-option-in-create-manual-order-modal`
- `107-featexpenses-1-click-admin-wallet-reimbursement-and-centralized-driver-expense-claims-view`
- `124-styleorders-harmonize-admin-pickup-time-dropdown-design-with-b2b-input-theme`

#### B. Standalone / Category Branches
For self-contained work not tied to a specific tracked issue number:

```bash
git checkout -b <type>/<short-descriptive-slug>
```

| Prefix | Usage | Example |
|---|---|---|
| `feature/` | New functional capability | `feature/order-delivery-notes` |
| `fix/` | Bug fix or vulnerability remediation | `fix/driver-onboarding-pincode` |
| `refactor/` | Code structure without altering behavior | `refactor/centralize-route-constants` |
| `docs/` | Documentation additions or updates | `docs/phase-1-prd-alignment-and-api-overhaul` |
| `test/` | Adding or updating unit/integration tests | `test/company-invoices-e2e` |

---

## 2. Commit Conventions

Commit messages must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```text
<type>(<scope>): <short imperative summary>

[optional body explaining rationale and background]

[optional footer referencing issues, e.g., Closes #124]
```

### Supported Types

- `feat`: A new user-facing feature or API capability.
- `fix`: A bug fix or defect correction.
- `refactor`: Code change that neither fixes a bug nor adds a feature.
- `docs`: Documentation-only updates.
- `test`: Adding missing tests or correcting existing tests.
- `chore`: Build scripts, dependency updates, or tool configurations.

### Examples

```text
feat(orders): implement scheduled pickup time validation
fix(wallet): enforce non-negative driver ledger balance constraint
docs(swagger): annotate controller routes with openapi tags and schemas
refactor(routes): eliminate hardcoded route strings and redundant aliases
```

---

## 3. Development & Verification Workflow

Before committing changes or opening a Pull Request, run the respective test and build commands across all affected workspaces:

### Backend API (`backend/`)
```bash
# TypeScript build check
npm --prefix backend run build

# Unit and integration test suite
npm --prefix backend test
```

### Admin Portal (`admin-portal/`)
```bash
# Production bundle and TypeScript typecheck
npm --prefix admin-portal run build

# Automated test suite
npm --prefix admin-portal run test
```

### B2B Company Portal (`b2b-portal/`)
```bash
# Production bundle and TypeScript typecheck
npm --prefix b2b-portal run build

# Automated test suite
npm --prefix b2b-portal run test
```

### Driver Mobile App (`driver-app/`)
```bash
# TypeScript typecheck
node driver-app/node_modules/typescript/bin/tsc -p driver-app/tsconfig.json --noEmit

# Automated test suite
npm --prefix driver-app run test
```

---

## 4. Pull Request Standards

When opening a Pull Request (PR):

1. **Target Branch**: Set base branch to `dev` (never target `main` directly for feature branches).
2. **Clear Title**: Match Conventional Commits format (e.g., `feat(trips): add closing otp verification`).
3. **Structured Body**:
   - **Summary of Changes**: What problem does this PR solve?
   - **PRD Alignment**: Confirm that changes align with Phase 1 scope and do not introduce out-of-scope features.
   - **Verification Results**: Include command outputs or test summary numbers (e.g., `41 test suites passed, 547 tests passed`).
   - **Linked Issues**: Reference corresponding issue tickets (e.g., `Closes #98`).

---

## 5. Code Review & Approval Rules

All PRs require review before merging:

- **Two-Reviewer Rule**: Architectural, schema, or financial settlement changes require sign-off from at least one core maintainer.
- **Documentation Integrity**: Existing docstrings, OpenAPI Swagger annotations, and Markdown documentation must be kept in sync.
- **Zero Regression Policy**: All existing unit and integration tests must pass with 0 failures.
- **No Hardcoded Secrets or Route Literals**: Passwords, API keys, and endpoint paths must use environment variables or centralized route constants.

---

## 6. Contribution Quality Checklist

Before submitting a PR, verify:

- [ ] Code compiles cleanly without TypeScript errors (`tsc --noEmit` or `run build`).
- [ ] All relevant test suites pass (`npm test`).
- [ ] No hardcoded route strings or URL paths (use canonical `*.routes.ts` constants).
- [ ] No fake or extraneous roles introduced (strictly `admin`, `partner`, `driver`).
- [ ] OpenAPI Swagger decorators are updated for any modified controller endpoints.
- [ ] No production secrets, passwords, or personal credentials are committed.
- [ ] Git commit messages adhere to Conventional Commits.

---

## 7. Related Documentation

- 📖 [Project Overview](../README.md)
- 📖 [Architecture Specification](architecture.md)
- 📖 [Roles & Permissions](roles-and-permissions.md)
- 📖 [Naming Conventions](naming-conventions.md)
- 📖 [Testing Guide](testing.md)
