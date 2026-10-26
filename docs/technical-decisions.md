# 📐 Architectural Decision Records (ADRs) & Engineering Rationale

This document chronicles the fundamental architectural and engineering decisions made during the design and implementation of the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [ADR 01: Modular Monolith vs Distributed Microservices](#adr-01-modular-monolith-vs-distributed-microservices)
- [ADR 02: PostgreSQL with Native In-Memory Fallback](#adr-02-postgresql-with-native-in-memory-fallback)
- [ADR 03: Rate Immutability & Historical Snapshotting](#adr-03-rate-immutability--historical-snapshotting)
- [ADR 04: Driver Financial Confidentiality & Data Sanitization](#adr-04-driver-financial-confidentiality--data-sanitization)
- [ADR 05: Dual-Admin Invoice Verification State Machine](#adr-05-dual-admin-invoice-verification-state-machine)
- [ADR 06: Dedicated OTP Engine with Dynamic Bypass Controls](#adr-06-dedicated-otp-engine-with-dynamic-bypass-controls)
- [ADR 07: High-Speed Postal PIN Code Caching](#adr-07-high-speed-postal-pin-code-caching)
- [ADR 08: Unguessable Public Reference Codes](#adr-08-unguessable-public-reference-codes)
- [Related Documentation](#related-documentation)

---

## ADR 01: Modular Monolith vs Distributed Microservices

### Status: Accepted
- **Context**: HireD coordinates order dispatch, driver assignment, real-time OTP completion, and instant digital wallet balance credits across multiple business domains.
- **Decision**: Adopt a **Modular Monolith** architecture built on **NestJS** instead of distributed microservices.
- **Rationale**:
  - Eliminates distributed transaction complexity (two-phase commits / saga orchestrators) when executing atomic trip closures and wallet credits.
  - Removes inter-service network latency and network partition risks.
  - Simplifies single-repository developer onboarding, local setup, and testing.
  - Maintains strict domain encapsulation via isolated NestJS modules (`@Module`), repositories, and services.

---

## ADR 02: PostgreSQL with Native In-Memory Fallback

### Status: Accepted
- **Context**: Financial ledgers, wallet credits, and corporate billing statements require strict ACID guarantees and high-precision decimal calculations.
- **Decision**: Use **PostgreSQL 14+** (hosted on Neon Serverless in cloud environments) with the native `pg` connection pool, supplemented by an automated in-memory SQL database fallback.
- **Rationale**:
  - Relational foreign-key constraints and check constraints enforce data integrity at the database engine level.
  - Arbitrary-precision numeric types (`DECIMAL(10,2)`) prevent IEEE 754 floating-point inaccuracies in currency computations.
  - The in-memory fallback enables zero-configuration local developer onboarding and offline continuous integration test execution when a local PostgreSQL server is unavailable.

---

## ADR 03: Rate Immutability & Historical Snapshotting

### Status: Accepted
- **Context**: Commercial split percentages agreed with enterprise partners (e.g. 30% driver / 70% company) may be modified by administrators over time. Modifying a company's rate must never alter historical earnings or closed financial statements.
- **Decision**: At the exact moment an order is accepted and a trip is generated, freeze immutable JSONB snapshots of company terms (`company_snapshot`) and driver credentials (`driver_snapshot`). Upon trip closure, persist the applied percentages and amounts to `trips` and `payroll_records`.
- **Rationale**:
  - Guarantees complete audit stability for accounting and tax compliance.
  - Prevents retroactive changes to driver wallet payouts or B2B billing statements.

---

## ADR 04: Driver Financial Confidentiality & Data Sanitization

### Status: Accepted
- **Context**: Exposing customer freight fares and platform commission margins to drivers causes rate disputes and cherry-picking of orders.
- **Decision**: Enforce strict data sanitization across all driver-facing endpoints via `sanitizeTripForUser()`.
- **Rationale**:
  - Drivers view operational dispatch information (pickup, drop, schedule, notes) but customer fares (`trip_amount`) and commission percentages are completely scrubbed from JSON responses.
  - Incomplete trips hide all payout figures; completed trips display only the driver's designated payout share (`driver_share_amount`).
  - Wallet transaction logs record descriptive entries without revealing company commission percentages.

---

## ADR 05: Dual-Admin Invoice Verification State Machine

### Status: Accepted
- **Context**: Monthly corporate billing statements represent high-value enterprise financial claims. Single-person approvals risk unauthorized fraud or calculation mistakes.
- **Decision**: Enforce a state machine transition requiring approval from two distinct platform administrators before an invoice is published (`draft` ➔ `pending_second_verification` ➔ `verified`/`published`).
- **Rationale**:
  - Eliminates single-operator risk through four-eyes principle governance.
  - Records both administrator user IDs, review comments, and timestamps in `statement_verifications`.

---

## ADR 06: Dedicated OTP Engine with Dynamic Bypass Controls

### Status: Accepted
- **Context**: Trip closure and driver mobile onboarding require secure 6-digit numeric OTP verification. However, third-party SMS delivery introduces latency during rapid development, automated UI testing, and offline demos.
- **Decision**: Implement a dedicated `otps` database table with attempt tracking and expiration, paired with an administrative toggle (`driver_signup_bypass_otp`) and configurable demo code (e.g., `123456`).
- **Rationale**:
  - Decouples OTP verification from volatile third-party SMS gateways during development and automated evaluation.
  - Enables administrators to toggle between strict live SMS delivery and demo bypass without restarting backend processes or altering code.

---

## ADR 07: High-Speed Postal PIN Code Caching

### Status: Accepted
- **Context**: Driver KYC onboarding resolves Indian Postal PIN codes to auto-populate city, district, and state. Repeated calls to external postal APIs introduce latency and rate-limit exhaustion.
- **Decision**: Create a dedicated `postal_pincode_cache` table in PostgreSQL that stores resolved localities, district, and state in structured JSONB.
- **Rationale**:
  - Subsequent lookups for previously requested PIN codes resolve in sub-millisecond database queries.
  - Reduces dependency on external postal APIs and eliminates rate-limit bottlenecks.

---

## ADR 08: Unguessable Public Reference Codes

### Status: Accepted
- **Context**: Exposing internal sequential database IDs (`orders.id = 1`, `trips.id = 101`) to enterprise clients and drivers risks competitive volume leakage and enumeration attacks.
- **Decision**: Generate alphanumeric, human-friendly, unguessable public reference codes (`order_number` e.g. `ORD-9K2M4X`, `trip_number` e.g. `TRP-7B3P1Q`) via Migration 015.
- **Rationale**:
  - Protects internal transaction volume metrics from external observers.
  - Provides concise, memorable reference codes suitable for SMS alerts, customer service tickets, and physical bills of lading.

---

## Related Documentation

- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular layers.
- 📖 **[Database Documentation](database.md)**: Schema definitions and migration evolution.
- 📖 **[Security Guidelines](security.md)**: Cryptographic defenses, RBAC, and data masking.
- 📖 **[API Documentation](api-documentation.md)**: RESTful endpoints catalogue and Swagger reference.
