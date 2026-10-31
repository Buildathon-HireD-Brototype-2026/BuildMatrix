# HireD Database Documentation

This document describes the database schema, collection/table purposes, foreign key relationships, performance indexes, and data integrity constraints for the HireD Transportation Management System (TMS). The database uses PostgreSQL as the primary relational SQL storage engine (with schema design compatible with document/collection representations).

---

## 🔗 Documentation Links

- [Root Project README](../README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/README.md))
- [Backend NestJS API README](../backend/README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/README.md))
- [Architecture & System Design Document](architecture.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/architecture.md))
- [Entity-Relationship (ER) Diagram](er-diagram.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/er-diagram.md))
- [Naming Conventions Document](naming-conventions.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/naming-conventions.md))

---

## Table of Contents
1. [Overview](#1-overview)
2. [Purpose of Each Collection / Table](#2-purpose-of-each-collection--table)
3. [Tables & Schema Definitions](#3-tables--schema-definitions)
4. [Foreign Key Relationships](#4-foreign-key-relationships)
5. [Indexes & Performance Considerations](#5-indexes--performance-considerations)
6. [Data Integrity & Precision Rules](#6-data-integrity--precision-rules)

---

## 1. Overview

The HireD database consists of **25 relational tables (collections)** designed to manage user authentication, B2B enterprise client accounts, compliance documentation, Indian postal PIN code lookups, driver onboarding & KYC dossier approval, dynamic availability slots, transport order intake, real-time trip execution with biometric selfie verification, immutable driver & company historical snapshots, operational expense logging, report generation audit logs, driver wallet balances, financial payroll settlements, month-end corporate invoicing with mandatory dual-admin verifications, and secure **OTP verification management**.

> **Schema Updates & Complete Migration History (35 Migrations)**:
> See the complete migration index below for detailed execution order. The schema evolved through 35 incremental scripts:
> - **001–003**: Relational baseline (users, companies, drivers, orders, trips, wallets, payroll, documents, and financial schemas).
> - **004–006**: Strict phone/email uniqueness constraints, driver availability calendar, and corporate compliance documents.
> - **007–012**: Multi-step driver KYC onboarding dossier, postal pincode cache, company lifecycle states, dynamic OTP bypass, and push notification tokens.
> - **013–016**: Company order scheduling, immutable driver & company credential snapshots, public reference codes (`ORD-`, `TRP-`), and automated revenue splits.
> - **017–020**: 6-digit trip completion OTP, platform vs. driver payroll schema alignment, and historical wallet reconciliations.
> - **021–026**: Dual-admin statement verification, invoice statement linking, order source tracking, published metadata, financial breakdowns, and state machine alignment.
> - **027–030**: Terminal state standardization (`closed`), B2B offline payment submissions (UTR proof), statement/invoice reference codes (`STM-`, `INV-`), and item quantities.
> - **031–033**: Immutable audit logs, wallet manual adjustment provenance, 100% split constraint enforcement, and 1-click trip expense reimbursement.

---

### Migration History

| # | Migration File | Description |
|---|---|---|
| `001` | `001_initial_schema.sql` | Base schema: `users`, `companies`, `drivers`, `orders`, `trips`, `wallets`, `payroll` |
| `002` | `002_driver_documents_upload_metadata.sql` | Document upload metadata and file path tracking (`original_filename`, `stored_filename`, `file_size`) |
| `003` | `003_be004_financial_schema.sql` | Financial ledger statements and settlement transactions |
| `004` | `004_auth_strict_uniqueness_validation.sql` | Strict phone (drivers) and email (admins/companies) uniqueness constraints |
| `005` | `004_review_feedback_schema_enhancements.sql` | Driver calendar, rejection notes, pre-trip selfie fields |
| `006` | `005_company_documents.sql` | Corporate registration and compliance document storage |
| `007` | `006_company_documents_constraints.sql` | Company document type uniqueness constraints (`company_id`, `document_type`) |
| `008` | `007_driver_kyc_onboarding_schema.sql` | Multi-step driver KYC dossier tracking (`kyc_current_step`, address, nominee) |
| `009` | `008_postal_pincode_cache.sql` | Indian postal pincode cache for instant city/state resolution |
| `010` | `009_company_lifecycle_status.sql` | Company lifecycle status tracking (`under_review`, `active`, `suspended`, `inactive`) |
| `011` | `010_system_settings.sql` | Dynamic driver signup OTP bypass toggle & demo OTP settings |
| `012` | `011_driver_nominee_phone.sql` | Nominee contact fields on driver profiles |
| `013` | `012_driver_push_token.sql` | Push notification device token storage for driver mobile app |
| `014` | `013_orders_company_enhancements.sql` | Company order scheduling, delivery notes, and cancellation tracking |
| `015` | `014_trip_driver_snapshot.sql` | Immutable driver credential snapshot at assignment time |
| `016` | `015_public_reference_codes.sql` | Public alphanumeric identifiers (`ORD-XXXXXX`, `TRP-XXXXXX`) |
| `017` | `016_trip_company_snapshot_and_shares.sql` | Immutable company snapshot, revenue split rights & auto-wallet payout |
| `018` | `017_trip_closing_otp.sql` | Dynamic 6-digit trip closing OTP column on trips table for delivery verification |
| `019` | `018_platform_shares_and_payroll_schema.sql` | Platform vs driver revenue split percentages and amounts in payroll schema |
| `020` | `019_fix_historical_payroll_and_platform_shares.sql` | Repairs historical payroll records and aligns trip share calculations with applied rates |
| `021` | `020_reconcile_driver_wallets_for_completed_trips.sql` | Backfills and reconciles driver wallet balances and ledger transactions for completed trips |
| `022` | `021_monthly_statements_creator_and_verification.sql` | Statement creator tracking (`created_by`) and dual-admin verification guard |
| `023` | `022_invoices_statement_link.sql` | Direct relational foreign key linking invoices to monthly statements (`statement_id`) |
| `024` | `023_add_order_source.sql` | Tracks order intake origin (`b2b_portal` vs `admin_manual`) |
| `025` | `024_monthly_statements_published_metadata.sql` | Records statement publication timestamp (`published_at`) and releasing administrator (`published_by`) |
| `026` | `025_add_statement_financial_breakdowns.sql` | Adds aggregated statement breakdowns (`total_driver_share`, `total_platform_share`) |
| `027` | `026_align_statement_status_enum.sql` | Standardizes statement state machine: `draft` → `pending_verification` → `verified` → `published` |
| `028` | `027_standardize_trip_closed_status.sql` | Standardizes terminal trip state to `closed` per PRD state machine |
| `029` | `028_invoice_payment_submission.sql` | Corporate offline payment submission tracking (UTR number, payment receipt proof URL) |
| `030` | `029_statement_and_invoice_reference_codes.sql` | Public human-friendly reference codes for statements (`STM-XXXXXX`) and invoices (`INV-XXXXXX`) |
| `031` | `030_accurate_invoice_item_quantities.sql` | Aligns invoice line-item quantities and unit prices with actual statement trip totals |
| `032` | `031_create_audit_logs_table.sql` | Immutable audit log table recording platform events, entity diffs, and admin actions |
| `033` | `031_wallet_manual_adjustments_audit.sql` | Extends wallet transactions with admin manual adjustment audit tracking and provenance |
| `034` | `032_enforce_company_split_constraint.sql` | Check constraint enforcing `driver_share_percent + platform_share_percent = 100` |
| `035` | `033_trip_expenses_reimbursement.sql` | 1-click trip expense reimbursement status tracking and wallet transaction linking |

---

## 2. Purpose of Each Collection / Table

Below is an exhaustive summary table followed by detailed purpose descriptions for every database collection / table in the HireD ecosystem.

### Summary Matrix: Collection / Table Purposes

| Collection / Table | Primary Business Purpose | Primary Data Producer | Key Consumers | Related Collections |
|---|---|---|---|---|
| [`users`](#31-users) | Central identity & authentication store for all system actors (Admin, Partner, Driver). Strictly keyed by `phone` for Drivers and by `email` for Admins/Partners. Direct link to B2B company via `company_id`. | Auth Service / Signup | Auth, Admin, B2B, Mobile App | [`companies`](#32-companies), [`drivers`](#34-drivers), [`otps`](#33-otps), [`refresh_tokens`](#325-refresh_tokens), [`statement_verifications`](#314-statement_verifications), [`orders`](#36-orders) |
| [`companies`](#32-companies) | B2B enterprise client profiles & commercial revenue-split settings. Strictly keyed by unique company `email`. Lifecycle status tracking. | Admin Portal | Companies Service, Payroll, Invoices | [`users`](#31-users), [`company_documents`](#322-company_documents), [`orders`](#36-orders), [`payroll_records`](#311-payroll_records), [`monthly_statements`](#312-monthly_statements) |
| [`company_documents`](#322-company_documents) | Enterprise corporate compliance documents (GSTIN, Certificate of Incorporation, PAN) and verification status. | B2B Portal Uploads | Admin Verification Service | [`companies`](#32-companies) |
| [`otps`](#33-otps) | Secure storage, attempt tracking, and expiration lifecycle management for numeric 6-digit OTP codes. | OTP Engine / Trips | Trips Module, Auth Module, Mobile App | [`users`](#31-users), [`trips`](#37-trips) |
| [`drivers`](#34-drivers) | Operational driver profile, license qualifications, full KYC onboarding state, address, nominee details, and push token. | Driver App Onboarding | Admin Portal, Driver App, Trips | [`users`](#31-users), [`driver_documents`](#35-driver_documents), [`driver_availability`](#320-driver_availability), [`trips`](#37-trips), [`wallets`](#39-wallets) |
| [`driver_documents`](#35-driver_documents) | Driver onboarding compliance docs (Driving License front/back, Aadhaar, PAN) & verification state. | Driver App Uploads | Admin Verification Service | [`drivers`](#34-drivers) |
| [`driver_availability`](#320-driver_availability) | Driver availability calendar schedule & working shift slot reservations. | Driver App / Admin | Dispatch Planner, Admin Portal | [`drivers`](#34-drivers) |
| [`postal_pincode_cache`](#323-postal_pincode_cache) | High-speed cache for Indian Postal PIN code geographic lookups (district, state, localities). | Geo Postal Service | Driver App, Admin Portal | [`drivers`](#34-drivers) |
| [`system_settings`](#324-system_settings) | Global dynamic system configuration key-value storage (OTP verification toggles, demo OTP). | Admin Settings Service | Auth Engine, Driver App | None |
| [`orders`](#36-orders) | B2B transport service orders intake ledger, unique reference codes (`order_number`), pickup contact coordination, scheduling, and cancellation audit. | B2B Portal / Admin | Orders Module, Trips Module | [`companies`](#32-companies), [`trips`](#37-trips), [`users`](#31-users) |
| [`trips`](#37-trips) | Active execution ledger, unique reference codes (`trip_number`), immutable driver & company snapshots, revenue shares, selfies, and OTP verification records. | Admin (Order Acceptance) | Driver App, B2B Tracker, Wallet | [`orders`](#36-orders), [`drivers`](#34-drivers), [`otps`](#33-otps), [`trip_expenses`](#38-trip_expenses), [`payroll_records`](#311-payroll_records) |
| [`trip_expenses`](#38-trip_expenses) | Operational expenses incurred during trips (tolls, fuel, parking). | Driver Mobile App | Expenses Module, Invoices Module | [`trips`](#37-trips) |
| [`report_generation_logs`](#321-report_generation_logs) | Audit log and tracking repository for generated export reports (PDF, CSV, Excel). | Admin / Reporting Service | Admin Audit, Finance Reports | [`users`](#31-users) |
| [`wallets`](#39-wallets) | Driver digital balance ledger holding earnings & payout credits. | System (Trip Completion) | Driver App, Wallet Service | [`drivers`](#34-drivers), [`wallet_transactions`](#310-wallet_transactions) |
| [`wallet_transactions`](#310-wallet_transactions) | Immutable audit log of all credit/debit transactions for driver wallets. | Payout Engine / Admin | Driver Wallet View, Financial Audit | [`wallets`](#39-wallets), [`trips`](#37-trips) |
| [`payroll_records`](#311-payroll_records) | Financial breakdown records of driver vs company payout shares per trip. | Atomic Payout Engine | Payroll Reports, Accounting | [`trips`](#37-trips), [`drivers`](#34-drivers), [`companies`](#32-companies) |
| [`monthly_statements`](#312-monthly_statements) | Consolidated monthly financial invoices generated for corporate clients. | Invoice Generator Job | B2B Portal, Admin Invoicing | [`companies`](#32-companies), [`statement_trips`](#313-statement_trips), [`statement_verifications`](#314-statement_verifications) |
| [`statement_trips`](#313-statement_trips) | Junction mapping linking individual closed trips to a monthly invoice. | Invoice Generator Job | Invoice Service | [`monthly_statements`](#312-monthly_statements), [`trips`](#37-trips) |
| [`statement_verifications`](#314-statement_verifications) | Dual-admin approval audit trail (2-person sign-off rule) before publishing invoices. | Admin 1 & Admin 2 | Invoices Verification Guard | [`monthly_statements`](#312-monthly_statements), [`users`](#31-users) |
| [`expenses`](#315-expenses) | Comprehensive store for operational and company-level business expenses. | Company Admin / Finance | Accounting, Profitability Reports | [`companies`](#32-companies), [`users`](#31-users) |
| [`payroll`](#316-payroll) | Employee salary administration, allowances, deductions, and payout status. | HR / Payroll Engine | Company Finance, Employee Portal | [`companies`](#32-companies), [`users`](#31-users) |
| [`statements`](#317-statements) | Period-based company financial account statements with wallet opening/closing balances. | Accounting Engine | B2B Portal, Company Finance | [`companies`](#32-companies), [`wallets`](#39-wallets) |
| [`invoices`](#318-invoices) | Corporate billing invoices for transportation and logistics services rendered. | Billing Service / Admin | B2B Accounts, Client Portal | [`companies`](#32-companies), [`users`](#31-users), [`invoice_items`](#319-invoice_items) |
| [`invoice_items`](#319-invoice_items) | Itemized line items and quantities tied to specific corporate invoices. | Billing Service | Invoicing Engine | [`invoices`](#318-invoices) |
| [`refresh_tokens`](#325-refresh_tokens) | Cryptographic SHA-256 hashed refresh token store for session persistence and anti-replay token rotation. | Auth Service / Login | Auth Module, Session Guard | [`users`](#31-users) |

---

### Detailed Purpose Descriptions

#### 2.1 `users`
- **Purpose**: Acts as the single source of truth for user credentials, authentication tokens, system roles (`admin`, `partner`, `driver`), account status (`active`, `blocked`, `pending`), and direct B2B company association (`company_id`).
- **Role-Based Unique Key Rules**:
  - **Driver Role**: The unique key is strictly the **mobile phone number** (`phone`). Driver email is optional, nullable, and not uniqueness-constrained, enabling rapid phone-first onboarding.
  - **Admin & Partner Roles**: The unique key is strictly the **email address** (`email`), required for corporate web portal login.
- **Why it Exists**: Secures access across all three application surfaces (Admin Web Portal, B2B Business Portal, and Driver Mobile App) with Role-Based Access Control (RBAC), directly linking partner accounts to enterprise companies without an extra junction table.

#### 2.2 `companies`
- **Purpose**: Represents corporate enterprise clients who order logistics services. Stores contact details, physical address, active status, **strictly required unique contact email**, and custom financial revenue-split parameters (`driver_share_percent` and `company_share_percent`).
- **Why it Exists**: Enables dynamic pricing splits per partner (e.g. 30% driver / 70% company), strictly prevents duplicate company registrations via mandatory unique corporate email, and forms the target entity for monthly billing statements.

#### 2.3 `otps`
- **Purpose**: Manages the end-to-end lifecycle of 6-digit numeric OTP codes, capturing target user or trip IDs, purpose types (`trip_close`, `trip_start`, `driver_login`, `phone_verification`), verification status (`pending`, `verified`, `expired`), attempt counters (max 3), and expiration timestamps (10-min lifetime).
- **Why it Exists**: Replaces unmanaged inline OTP strings with a dedicated, secure OTP verification engine that enforces rate limiting, attempt tracking, and automatic expiration to prevent brute-force trip closing or unauthorized access.

#### 2.4 `drivers`
- **Purpose**: Stores operational profiles for registered transport drivers, including driving license number, license type classification (`bike`, `car`, `heavy_vehicle`, `three_wheeler`), license expiration date, date of birth, and operational status.
- **Why it Exists**: Separates driver qualification and license category data from generic user credentials in [`users`](#31-users), enabling license compliance auditing, driver qualification matching, and availability status management (`active`, `blocked`, `pending`). Vehicle details are decoupled from driver profiles and assigned dynamically per order/trip.

#### 2.5 `driver_documents`
- **Purpose**: Stores metadata and file storage references for onboarding verification documents (Driving License, Identity Verification - Aadhaar/PAN).
- **Why it Exists**: Enforces mandatory compliance verification before a driver is marked active and assigned to live trips.

#### 2.6 `orders`
- **Purpose**: Maintains the service order lifecycle from initial request to acceptance or rejection. Captures pickup/drop locations, requested dates/times, required vehicle types, estimated fare amounts, and rejection reasons.
- **Why it Exists**: Serves as the order inbox for Admins and B2B clients, bridging client demand with transport execution.

#### 2.7 `trips`
- **Purpose**: Tracks live trip execution details created when an order is accepted and assigned to a driver. Stores final trip fare, actual start/end timestamps, ongoing operational notes, and linkages to security OTP records in [`otps`](#33-otps).
- **Why it Exists**: Core operational entity that drives trip tracking, OTP verification on completion, expense aggregation, and automatic financial payout generation.

#### 2.8 `trip_expenses`
- **Purpose**: Logs itemized operational expenses incurred by the driver during trip execution, such as highway tolls, parking fees, and fuel charges, along with receipt image URLs.
- **Why it Exists**: Enables accurate reimbursement tracking and inclusion of trip expenses into month-end B2B corporate invoices.

#### 2.9 `wallets`
- **Purpose**: Holds current digital wallet balances (in INR) for registered drivers.
- **Why it Exists**: Provides instant access to accumulated driver earnings immediately upon trip completion, decoupling real-time wallet credits from periodic bank transfers.

#### 2.10 `wallet_transactions`
- **Purpose**: An immutable transaction ledger recording every financial credit (trip payout share) or debit (withdrawal/adjustment) affecting a driver's wallet.
- **Why it Exists**: Ensures full financial traceability, balance auditing, and prevention of double-crediting through unique transaction records.

#### 2.11 `payroll_records`
- **Purpose**: Stores immutable financial split calculations for completed trips, snapshotting applied driver rates, driver payout amount, company revenue share, and payout status (`credited`, `processed`).
- **Why it Exists**: Protects financial historical data against future changes to company split percentages, guaranteeing audit integrity for accounting and tax reporting.

#### 2.12 `monthly_statements`
- **Purpose**: Consolidated month-end billing invoice statements for B2B partner companies, aggregating total trips, base amounts, incurred expenses, net payable totals, and approval status (`draft`, `pending_verification`, `verified`, `published`).
- **Why it Exists**: Replaces manual invoicing with automated month-end consolidation for corporate billing.

#### 2.13 `statement_trips`
- **Purpose**: Junction table linking individual closed trips in [`trips`](#37-trips) to a generated [`monthly_statements`](#312-monthly_statements), storing snapshotted trip amounts.
- **Why it Exists**: Provides granular line-item auditing for corporate invoices, allowing B2B clients to inspect every trip included in their monthly statement.

#### 2.14 `statement_verifications`
- **Purpose**: Logs individual admin approval actions on monthly statements, recording verifier user IDs, approval status (`approved`, `rejected`), comments, and timestamps.
- **Why it Exists**: Enforces the mandatory **Two-Person Verification Rule** (Admin 1 + Admin 2 sign-off) before an enterprise invoice can be published or distributed to clients.

---

## 3. Tables & Schema Definitions

### 3.1 `users`
Stores user accounts for Admins, B2B Partners, and Drivers.
- `id` (SERIAL PRIMARY KEY): Unique user identifier.
- `company_id` (INTEGER REFERENCES [`companies(id)`](#32-companies) ON DELETE SET NULL): Foreign Key to B2B partner company (null for Admins/Drivers).
- `name` (VARCHAR NOT NULL): Full name of the user.
- `email` (VARCHAR): Unique email address used for login by Admins and B2B Partners (enforced via partial index `idx_users_admin_partner_email`). Optional/nullable for Drivers.
- `phone` (VARCHAR): Primary contact and unique authentication identifier for Drivers (enforced on normalized 10 digits via partial unique index `idx_users_driver_phone_unique`). Optional for Admins/Partners.
- `password_hash` (VARCHAR NOT NULL): Password hash (Argon2 / Bcrypt).
- `role` (VARCHAR NOT NULL): User role (`admin`, `partner`, `driver`).
- `status` (VARCHAR NOT NULL DEFAULT 'active'): Account status (`active`, `blocked`, `pending`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Account creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Account update timestamp.

### 3.2 `companies`
Stores B2B Partner companies, commercial revenue sharing rules, and active account lifecycle state.
- `id` (SERIAL PRIMARY KEY): Unique company identifier.
- `name` (VARCHAR NOT NULL): Company legal/operating name.
- `contact_name` (VARCHAR): Primary contact person name.
- `email` (VARCHAR NOT NULL UNIQUE): Primary corporate contact email (strictly required and unique across companies, enforced via index `idx_companies_email_unique`).
- `phone` (VARCHAR): Primary contact phone.
- `address` (TEXT): Physical business address.
- `status` (VARCHAR NOT NULL DEFAULT 'active'): Company status (`active`, `suspended`, `inactive`, `blocked`, `pending`).
- `driver_share_percent` (DECIMAL(5,2) NOT NULL DEFAULT 30.00): Driver payout share percentage (e.g. 30.00 for 30%).
- `company_share_percent` (DECIMAL(5,2) NOT NULL DEFAULT 70.00): Company share percentage (e.g. 70.00 for 70%).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Record creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Record update timestamp.

### 3.3 `otps`
Stores 6-digit verification codes, attempt counters, and expiration lifecycle data.
- `id` (SERIAL PRIMARY KEY): Unique OTP record identifier.
- `user_id` (INTEGER REFERENCES [`users(id)`](#31-users) ON DELETE CASCADE): Foreign Key to target user (optional).
- `trip_id` (INTEGER REFERENCES [`trips(id)`](#37-trips) ON DELETE CASCADE): Foreign Key to associated trip (optional).
- `otp_code` (VARCHAR(6) NOT NULL): 6-digit numeric verification OTP code.
- `purpose` (VARCHAR NOT NULL): Verification purpose (`trip_close`, `trip_start`, `driver_login`, `phone_verification`).
- `status` (VARCHAR NOT NULL DEFAULT 'pending'): Verification status (`pending`, `verified`, `expired`).
- `attempts` (INTEGER NOT NULL DEFAULT 0): Number of verification attempts recorded (max 3 attempts).
- `expires_at` (TIMESTAMP NOT NULL): Timestamp when OTP expires (10-minute lifetime).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Generation timestamp.
- `verified_at` (TIMESTAMP): Verification timestamp.

### 3.4 `drivers`
Stores comprehensive operational driver profiles, KYC submission states, and mobile push notification credentials.
- `id` (SERIAL PRIMARY KEY): Unique driver identifier.
- `user_id` (INTEGER NOT NULL UNIQUE REFERENCES [`users(id)`](#31-users) ON DELETE CASCADE): Foreign Key to user account.
- `date_of_birth` (DATE): Date of birth.
- `gender` (VARCHAR(20)): Driver gender identification.
- `license_number` (VARCHAR): Driving license number.
- `license_expiry` (DATE): Driving license expiration date.
- `license_type` (VARCHAR NOT NULL DEFAULT 'car'): Type / category of driving license held by driver (`bike`, `car`, `heavy_vehicle`, `three_wheeler`).
- `profile_photo_url` (VARCHAR(500)): Profile face selfie / live identity photo URL captured during driver onboarding.
- `selfie_url` (VARCHAR(500)): Onboarding identity selfie verification URL.
- `address` (TEXT): Full physical residential address or structured JSON string.
- `pincode` (VARCHAR(10)): Indian Postal PIN code for postal address resolution.
- `city` (VARCHAR(100)): City or locality resolved via pin code lookup or selected from dropdown.
- `district` (VARCHAR(100)): Administrative district auto-populated via PIN lookup.
- `state` (VARCHAR(100)): Indian State auto-populated via PIN lookup.
- `nominee_name` (VARCHAR(255)): Full legal name of designated emergency nominee.
- `nominee_relation` (VARCHAR(100)): Relationship of nominee to driver (e.g., Spouse, Parent, Sibling).
- `nominee_dob` (DATE): Date of birth of designated nominee.
- `nominee_id_type` (VARCHAR(50)): Government ID type of nominee (`aadhaar`, `voter_id`, `pan`).
- `nominee_id_number` (VARCHAR(100)): Document ID number of nominee.
- `nominee_id_url` (VARCHAR(500)): Document storage URL for nominee identification proof.
- `nominee_phone` (VARCHAR(50)): Emergency contact mobile phone number of nominee.
- `expo_push_token` (TEXT): Expo push notification token registered from the driver mobile app for instant dispatch and KYC alerts.
- `kyc_current_step` (INTEGER NOT NULL DEFAULT 1): Step marker in multi-step onboarding wizard (1 = Personal Info, 2 = Driving License, 3 = Aadhaar, 4 = PAN, 5 = Nominee).
- `submitted_at` (TIMESTAMP): Timestamp when driver completed and submitted full dossier for admin review.
- `reviewed_at` (TIMESTAMP): Timestamp when admin completed KYC dossier review.
- `reviewed_by` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): Admin user ID who reviewed the driver KYC submission.
- `rejection_reason` (TEXT): Comprehensive feedback notes provided by admin upon rejection.
- `rejected_fields` (TEXT[]): List of specific document keys rejected for targeted re-upload.
- `status` (VARCHAR NOT NULL DEFAULT 'pending'): Operational status (`active`, `inactive`, `blocked`, `pending`, `under_review`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Driver creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Driver update timestamp.

### 3.5 `driver_documents`
Stores multi-document uploads (both front and back images) with verification audit notes.
- `id` (SERIAL PRIMARY KEY): Unique document identifier.
- `driver_id` (INTEGER NOT NULL REFERENCES [`drivers(id)`](#34-drivers) ON DELETE CASCADE): Foreign Key to driver.
- `document_type` (VARCHAR NOT NULL): Document type (`license`, `identity`, `aadhaar`, `pan`, `selfie`).
- `document_url` (VARCHAR NOT NULL): Primary / front-side file URL / storage path.
- `back_document_url` (VARCHAR(500)): Back-side image storage URL (for two-sided identity and license cards).
- `document_number` (VARCHAR(100)): Extracted document ID number (e.g. DL or Aadhaar number).
- `issue_date` (DATE): Document issuance date.
- `expiry_date` (DATE): Document expiration date.
- `verification_status` (VARCHAR NOT NULL DEFAULT 'pending'): Status (`pending`, `verified`, `rejected`).
- `rejection_note` (TEXT): Specific reason recorded if document is rejected by admin reviewer.
- `original_filename` (VARCHAR(255)): Original uploaded filename.
- `stored_filename` (VARCHAR(255)): Storage bucket unique file key.
- `mime_type` (VARCHAR(100)): Upload MIME type (`image/jpeg`, `image/png`, `application/pdf`).
- `file_size` (INTEGER): Upload file size in bytes.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Upload timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.6 `orders`
Stores service orders placed by B2B partners or logged by Admin.
- `id` (SERIAL PRIMARY KEY): Unique internal primary key.
- `order_number` (VARCHAR(20) NOT NULL UNIQUE): Human-friendly, unguessable public reference code (e.g., `ORD-9K2M4X`).
- `company_id` (INTEGER NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `pickup_location` (TEXT NOT NULL): Pickup address & instructions.
- `drop_location` (TEXT NOT NULL): Destination drop address.
- `requested_date` (DATE NOT NULL): Date for requested service.
- `requested_time` (TIME NOT NULL): Requested time for service.
- `scheduled_at` (TIMESTAMP): Combined scheduled pickup timestamp (denormalized from requested_date + requested_time).
- `vehicle_type` (VARCHAR): Requested vehicle category (`bike`, `car`, `truck`, `three_wheeler`).
- `estimated_amount` (DECIMAL(10,2)): Estimated order fare.
- `contact_person` (VARCHAR(255)): On-site pickup contact coordinator name.
- `contact_phone` (VARCHAR(50)): On-site pickup coordinator contact phone number.
- `notes` (TEXT): Special delivery instructions, cargo handling notes, or customer remarks.
- `estimated_duration_minutes` (INTEGER): Estimated trip duration in minutes.
- `estimated_distance_km` (DECIMAL(6,2)): Estimated trip distance in kilometers.
- `status` (VARCHAR NOT NULL DEFAULT 'received'): Order status (`received`, `accepted`, `rejected`, `cancelled`).
- `rejection_reason` (TEXT): Reason recorded if rejected by Admin.
- `rejected_by` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): Audit user ID of Admin rejecting order.
- `rejected_at` (TIMESTAMP): Audit timestamp when order was rejected.
- `cancelled_at` (TIMESTAMP): Timestamp when company or customer cancelled the order.
- `cancelled_by` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): User ID who cancelled the order.
- `cancellation_reason` (TEXT): Justification provided upon order cancellation.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Order timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

> [!NOTE]
> **Data Model Cleanup**: Destination receiver contact fields (`receiver_phone`) and passenger count (`passenger_count`) have been permanently dropped in favor of direct on-site pickup coordinator contact details (`contact_person`, `contact_phone`).

### 3.7 `trips`
Stores active, unassigned, ongoing, and closed trip records created when orders are accepted. Retains complete immutable historical snapshots of driver qualifications and company commercial share rights locked at the time of trip creation.
- `id` (SERIAL PRIMARY KEY): Unique internal primary key.
- `trip_number` (VARCHAR(20) NOT NULL UNIQUE): Human-friendly, unguessable public reference code (e.g., `TRP-7B3P1Q`).
- `order_id` (INTEGER NOT NULL UNIQUE REFERENCES [`orders(id)`](#36-orders) ON DELETE RESTRICT): Foreign Key to order.
- `driver_id` (BIGINT REFERENCES [`drivers(id)`](#34-drivers) ON DELETE RESTRICT): Foreign Key to assigned driver (nullable to support unassigned trip pool awaiting dynamic assignment).
- `notes` (TEXT): Operational notes or driver assignment instructions.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Agreed gross trip fare.
- `driver_name` (VARCHAR(255)): Historical driver full name snapshotted at assignment time.
- `driver_phone` (VARCHAR(50)): Historical driver phone snapshotted at assignment time.
- `driver_license_number` (VARCHAR(100)): Historical driver license number snapshotted at assignment time.
- `driver_license_expiry` (DATE): Historical license expiry date snapshotted at assignment time.
- `driver_address` (TEXT): Historical driver address snapshotted at assignment time.
- `driver_snapshot` (JSONB): Complete structured immutable JSON snapshot of driver profile and license credentials at assignment time.
- `company_name` (VARCHAR(255)): Historical corporate partner name snapshotted at trip creation time.
- `company_phone` (VARCHAR(50)): Historical corporate contact phone snapshotted at trip creation time.
- `company_email` (VARCHAR(255)): Historical corporate contact email snapshotted at trip creation time.
- `company_address` (TEXT): Historical corporate address snapshotted at trip creation time.
- `driver_share_percent` (DECIMAL(5,2) DEFAULT 30.00): Driver payout share percentage snapshotted from company profile at trip creation time.
- `company_share_percent` (DECIMAL(5,2) DEFAULT 70.00): Company revenue share percentage snapshotted from company profile at trip creation time.
- `driver_share_amount` (DECIMAL(10,2)): Exact monetary payout credited to driver's digital wallet upon completion.
- `company_share_amount` (DECIMAL(10,2)): Exact monetary share retained by company / platform upon completion.
- `company_snapshot` (JSONB): Complete structured immutable JSON snapshot of company commercial settings and split rights at trip creation time.
- `closing_otp` (VARCHAR(6)): 6-digit trip completion verification code provided by the client upon drop-off.
- `start_time` (TIMESTAMP): Actual trip start timestamp.
- `end_time` (TIMESTAMP): Actual trip completion timestamp.
- `start_selfie_url` (VARCHAR(500)): Driver biometric selfie verification URL captured at trip start.
- `closure_selfie_url` (VARCHAR(500)): Driver biometric selfie verification URL captured upon OTP trip completion.
- `eta` (TIMESTAMP): Estimated time of arrival.
- `estimated_duration_minutes` (INTEGER): Estimated trip duration in minutes.
- `estimated_distance_km` (DECIMAL(6,2)): Estimated trip distance in kilometers.
- `status` (VARCHAR NOT NULL DEFAULT 'unassigned'): Status (`unassigned`, `assigned`, `ongoing`, `completed`, `cancelled`).
- `payment_method` (VARCHAR(50) DEFAULT 'wallet'): Payment settlement mechanism (`wallet`, `cash`, `bank_transfer`, `upi`, `cheque`).
- `external_transaction_id` (VARCHAR(100)): External audit transaction reference (UTR #, Cheque #, or offline Cash receipt ID).
- `settled_at` (TIMESTAMP): Audit timestamp when external offline settlement was finalized.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Trip creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.8 `trip_expenses`
Stores expenses logged by the driver during a trip prior to trip completion.
- `id` (SERIAL PRIMARY KEY): Unique expense identifier.
- `trip_id` (INTEGER NOT NULL REFERENCES [`trips(id)`](#37-trips) ON DELETE CASCADE): Foreign Key to trip.
- `expense_type` (VARCHAR NOT NULL): Expense classification (`toll`, `parking`, `fuel`, `other`).
- `amount` (DECIMAL(10,2) NOT NULL): Expense amount.
- `description` (TEXT): Description / note.
- `receipt_url` (VARCHAR): Receipt image URL / storage reference.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Expense logging timestamp.

### 3.9 `wallets`
Stores current digital wallet balances for drivers.
- `id` (SERIAL PRIMARY KEY): Unique wallet identifier.
- `driver_id` (INTEGER NOT NULL UNIQUE REFERENCES [`drivers(id)`](#34-drivers) ON DELETE CASCADE): Foreign Key to driver.
- `balance` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Current wallet balance in INR.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Wallet creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.10 `wallet_transactions`
Audit log of all credits and debits to driver wallets.
- `id` (SERIAL PRIMARY KEY): Unique transaction identifier.
- `wallet_id` (INTEGER NOT NULL REFERENCES [`wallets(id)`](#39-wallets) ON DELETE CASCADE): Foreign Key to wallet.
- `trip_id` (INTEGER REFERENCES [`trips(id)`](#37-trips) ON DELETE SET NULL): Foreign Key to trip (null for manual adjustments).
- `transaction_type` (VARCHAR NOT NULL): Transaction type (`credit`, `debit`).
- `amount` (DECIMAL(10,2) NOT NULL): Transaction amount.
- `description` (TEXT): Transaction narrative (e.g., "Trip #101 payout share (30%)").
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Transaction timestamp.

### 3.11 `payroll_records`
Immutable financial payroll records produced upon trip completion.
- `id` (SERIAL PRIMARY KEY): Unique record identifier.
- `trip_id` (INTEGER NOT NULL UNIQUE REFERENCES [`trips(id)`](#37-trips) ON DELETE RESTRICT): Foreign Key to trip.
- `driver_id` (INTEGER NOT NULL REFERENCES [`drivers(id)`](#34-drivers) ON DELETE RESTRICT): Foreign Key to driver.
- `company_id` (INTEGER NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Total trip price.
- `applied_rate` (DECIMAL(5,2) NOT NULL): Driver percentage rate applied at close.
- `driver_amount` (DECIMAL(10,2) NOT NULL): Calculated driver payout amount.
- `company_amount` (DECIMAL(10,2) NOT NULL): Calculated company share amount.
- `total_amount` (DECIMAL(10,2) NOT NULL): Gross trip total (`driver_amount + company_amount`).
- `payment_status` (VARCHAR NOT NULL DEFAULT 'pending'): Payment state (`pending`, `paid`).
- `payout_status` (VARCHAR NOT NULL DEFAULT 'credited'): Wallet status (`pending`, `credited`, `processed`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.12 `monthly_statements`
Consolidated month-end invoices for B2B partner companies.
- `id` (SERIAL PRIMARY KEY): Unique statement identifier.
- `company_id` (INTEGER NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `month` (INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12)): Calendar month (1-12).
- `year` (INTEGER NOT NULL): Calendar year (e.g., 2026).
- `total_trips` (INTEGER NOT NULL DEFAULT 0): Total closed trips count in statement.
- `total_amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Sum of trip amounts.
- `total_expenses` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Sum of trip expenses.
- `net_amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Net payable amount.
- `status` (VARCHAR NOT NULL DEFAULT 'draft'): Statement status (`draft`, `pending_verification`, `verified`, `published`, with legacy compatibility for `pending_second_verification`, `sent`). Enforced via check constraint `chk_monthly_statement_status`.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.13 `statement_trips`
Junction table mapping individual closed trips to a monthly statement.
- `id` (SERIAL PRIMARY KEY): Unique line item identifier.
- `statement_id` (INTEGER NOT NULL REFERENCES [`monthly_statements(id)`](#312-monthly_statements) ON DELETE CASCADE): Foreign Key to statement.
- `trip_id` (INTEGER NOT NULL REFERENCES [`trips(id)`](#37-trips) ON DELETE RESTRICT): Foreign Key to trip.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Snapshotted trip price.

### 3.14 `statement_verifications`
Audit record of admin approvals for monthly statements (requires 2 distinct admins).
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique verification log identifier.
- `statement_id` (BIGINT NOT NULL REFERENCES [`monthly_statements(id)`](#312-monthly_statements) ON DELETE CASCADE): Foreign Key to statement.
- `verified_by` (BIGINT NOT NULL REFERENCES [`users(id)`](#31-users) ON DELETE RESTRICT): Foreign Key to admin user.
- `status` (VARCHAR NOT NULL DEFAULT 'approved'): Action (`approved`, `rejected`).
- `comments` (TEXT): Verification notes / remarks.
- `verified_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Approval timestamp.

### 3.15 `expenses`
Stores all expenses incurred by a company.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique expense identifier.
- `company_id` (BIGINT NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE CASCADE): Foreign Key to company.
- `category` (VARCHAR(100) NOT NULL): Expense category (e.g. Fuel, Tolls, Office, Maintenance).
- `amount` (DECIMAL(12,2) NOT NULL CHECK (amount >= 0)): Monetary expense amount.
- `description` (TEXT): Expense details / reason.
- `expense_date` (DATE NOT NULL DEFAULT CURRENT_DATE): Date of expense.
- `payment_method` (VARCHAR(50) NOT NULL): Cash, bank transfer, UPI, corporate card.
- `created_by` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): User who recorded the expense.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.16 `payroll`
Manages employee salaries and payroll payments for each company.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique payroll identifier.
- `company_id` (BIGINT NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `employee_id` (BIGINT NOT NULL REFERENCES [`users(id)`](#31-users) ON DELETE RESTRICT): Foreign Key to employee.
- `basic_salary` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (basic_salary >= 0)): Base salary amount.
- `allowances` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0)): Additional allowances.
- `deductions` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (deductions >= 0)): Total deductions.
- `net_salary` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (net_salary >= 0)): Calculated final payable salary.
- `payroll_month` (VARCHAR(20) NOT NULL): Salary period (e.g., '2026-10').
- `payment_status` (VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed'))): Payout status.
- `payment_date` (TIMESTAMP): Actual date and time salary was disbursed.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.17 `statements`
Stores generated periodic financial account statements for companies tied to their digital wallet.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique statement identifier.
- `company_id` (BIGINT NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `wallet_id` (BIGINT NOT NULL REFERENCES [`wallets(id)`](#39-wallets) ON DELETE RESTRICT): Foreign Key to company wallet.
- `start_date` (DATE NOT NULL): Statement period start.
- `end_date` (DATE NOT NULL): Statement period end.
- `opening_balance` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Wallet balance at period start.
- `total_credits` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Total incoming wallet credits.
- `total_debits` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Total outgoing wallet debits.
- `closing_balance` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Wallet balance at period end.
- `generated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Statement generation timestamp.

### 3.18 `invoices`
Stores invoices generated for company-related payments, client billings, and transportation services.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique invoice identifier.
- `company_id` (BIGINT NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `invoice_number` (VARCHAR(100) NOT NULL UNIQUE): Unique sequential invoice tracking code.
- `customer_id` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): Reference to billed customer or corporate account.
- `issue_date` (DATE NOT NULL DEFAULT CURRENT_DATE): Invoice generation date.
- `due_date` (DATE NOT NULL): Payment due date.
- `subtotal` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0)): Pre-tax subtotal.
- `tax_amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0)): Tax amount.
- `discount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (discount >= 0)): Promotional discount.
- `total_amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0)): Final gross invoice amount.
- `payment_status` (VARCHAR(50) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid', 'overdue'))): Payment state.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.19 `invoice_items`
Itemized line items and quantities tied to specific corporate invoices.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique line item identifier.
- `invoice_id` (BIGINT NOT NULL REFERENCES [`invoices(id)`](#318-invoices) ON DELETE CASCADE): Foreign Key to invoice.
- `description` (TEXT NOT NULL): Service or item description.
- `quantity` (DECIMAL(10,2) NOT NULL DEFAULT 1.00 CHECK (quantity > 0)): Units or hours.
- `unit_price` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (unit_price >= 0)): Price per unit.
- `amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0)): Calculated line total (`quantity * unit_price`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.

### 3.20 `driver_availability`
Driver availability calendar schedule and shift slot management for intelligent dispatching.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique schedule slot identifier.
- `driver_id` (BIGINT NOT NULL REFERENCES [`drivers(id)`](#34-drivers) ON DELETE CASCADE): Foreign Key to driver.
- `date` (DATE NOT NULL): Shift date.
- `start_time` (TIME NOT NULL): Shift start time.
- `end_time` (TIME NOT NULL): Shift end time (enforced `CHECK (end_time > start_time)`).
- `status` (VARCHAR(50) NOT NULL DEFAULT 'available'): Availability status (`available`, `booked`, `unavailable`, `leave`).
- `notes` (TEXT): Driver or admin schedule remarks.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.21 `report_generation_logs`
Audit log repository tracking asynchronous and on-demand report exports.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique log identifier.
- `user_id` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): User requesting report generation.
- `report_type` (VARCHAR(100) NOT NULL): Report category (e.g., `trips_summary`, `driver_payroll`, `b2b_invoices`).
- `format` (VARCHAR(20) NOT NULL DEFAULT 'pdf'): File output format (`pdf`, `csv`, `xlsx`).
- `parameters` (JSONB): Query parameters, date ranges, and filters used for report generation.
- `file_url` (VARCHAR(500)): S3/Storage bucket download URL.
- `status` (VARCHAR(50) NOT NULL DEFAULT 'completed'): Processing status (`pending`, `completed`, `failed`).
- `generated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Generation timestamp.

### 3.22 `company_documents`
Stores corporate compliance documents (e.g. GSTIN, Certificate of Incorporation, PAN) uploaded by B2B enterprise clients.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique company document identifier.
- `company_id` (BIGINT NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE CASCADE): Foreign Key to company.
- `document_type` (VARCHAR(50) NOT NULL): Compliance document category (`gst_certificate`, `pan_card`, `incorporation_cert`, `msme_cert`).
- `document_url` (VARCHAR(500) NOT NULL): Document storage URL.
- `original_filename` (VARCHAR(255)): Name of the file when uploaded by client.
- `stored_filename` (VARCHAR(255)): Unique storage object identifier.
- `mime_type` (VARCHAR(100)): Upload MIME type (`application/pdf`, `image/png`, `image/jpeg`).
- `file_size` (INTEGER): File size in bytes.
- `expiry_date` (DATE): Document expiration date (if applicable).
- `verification_status` (VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected'))): Compliance review state.
- `notes` (TEXT): Admin verification review notes or rejection feedback.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Upload timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.23 `postal_pincode_cache`
High-speed database cache storing Indian Postal PIN code geospatial resolutions to eliminate repeated external API calls.
- `pincode` (VARCHAR(6) PRIMARY KEY): 6-digit Indian Postal PIN code.
- `state` (VARCHAR(100) NOT NULL): Official Indian State name.
- `district` (VARCHAR(100) NOT NULL): Official Indian District name.
- `localities` (JSONB DEFAULT '[]'::jsonb): List of post offices / sub-district localities under this PIN code.
- `source` (VARCHAR(50) DEFAULT 'india_post'): Data provider origin tag.
- `created_at` (TIMESTAMP WITH TIME ZONE DEFAULT NOW()): Cache record creation timestamp.
- `updated_at` (TIMESTAMP WITH TIME ZONE DEFAULT NOW()): Cache record update timestamp.

### 3.24 `system_settings`
Global system configuration key-value storage managing runtime toggles and operational defaults.
- `key` (VARCHAR(100) PRIMARY KEY): Configuration parameter key (e.g., `driver_signup_otp_verification_enabled`, `driver_signup_demo_otp`).
- `value` (TEXT NOT NULL): Serialized configuration value.
- `description` (TEXT): Operational description of the configuration setting.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Timestamp when configuration was last updated.

### 3.25 `refresh_tokens`
Cryptographic refresh token storage enabling stateless access token authentication with secure in-database rotation and anti-theft revocation.
- `id` (BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY): Unique refresh token record identifier.
- `user_id` (BIGINT NOT NULL REFERENCES [`users(id)`](#31-users) ON DELETE CASCADE): Foreign Key to user account.
- `token_hash` (VARCHAR(255) NOT NULL): Cryptographic SHA-256 hash of the issued refresh token.
- `ip_address` (VARCHAR(100)): IP address of the client at token issuance.
- `user_agent` (TEXT): Browser / mobile device user agent string.
- `expires_at` (TIMESTAMP NOT NULL): Timestamp when refresh token expires (7-day validity).
- `revoked` (BOOLEAN NOT NULL DEFAULT FALSE): Revocation flag indicating whether the token was rotated, logged out, or revoked.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Issuance timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

---

## 4. Foreign Key Relationships

See the visual relationships diagram in [er-diagram.md](er-diagram.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/er-diagram.md)).

| Parent Collection / Table | Parent Field | Child Collection / Table | Child Field | Constraint Type |
|---|---|---|---|---|
| [`companies`](#32-companies) | `id` | [`users`](#31-users) | `company_id` | ON DELETE SET NULL |
| [`users`](#31-users) | `id` | [`otps`](#33-otps) | `user_id` | ON DELETE CASCADE |
| [`trips`](#37-trips) | `id` | [`otps`](#33-otps) | `trip_id` | ON DELETE CASCADE |
| [`users`](#31-users) | `id` | [`drivers`](#34-drivers) | `user_id` | ON DELETE CASCADE |
| [`drivers`](#34-drivers) | `id` | [`driver_documents`](#35-driver_documents) | `driver_id` | ON DELETE CASCADE |
| [`drivers`](#34-drivers) | `id` | [`driver_availability`](#320-driver_availability) | `driver_id` | ON DELETE CASCADE |
| [`companies`](#32-companies) | `id` | [`company_documents`](#322-company_documents) | `company_id` | ON DELETE CASCADE |
| [`users`](#31-users) | `id` | [`refresh_tokens`](#325-refresh_tokens) | `user_id` | ON DELETE CASCADE |
| [`companies`](#32-companies) | `id` | [`orders`](#36-orders) | `company_id` | ON DELETE RESTRICT |
| [`users`](#31-users) | `id` | [`orders`](#36-orders) | `rejected_by` | ON DELETE SET NULL |
| [`users`](#31-users) | `id` | [`orders`](#36-orders) | `cancelled_by` | ON DELETE SET NULL |
| [`users`](#31-users) | `id` | [`drivers`](#34-drivers) | `reviewed_by` | ON DELETE SET NULL |
| [`orders`](#36-orders) | `id` | [`trips`](#37-trips) | `order_id` | ON DELETE RESTRICT |
| [`drivers`](#34-drivers) | `id` | [`trips`](#37-trips) | `driver_id` | ON DELETE SET NULL |
| [`trips`](#37-trips) | `id` | [`trip_expenses`](#38-trip_expenses) | `trip_id` | ON DELETE CASCADE |
| [`users`](#31-users) | `id` | [`report_generation_logs`](#321-report_generation_logs) | `user_id` | ON DELETE SET NULL |
| [`companies`](#32-companies) | `id` | [`wallets`](#39-wallets) | `company_id` | ON DELETE CASCADE |
| [`drivers`](#34-drivers) | `id` | [`wallets`](#39-wallets) | `driver_id` | ON DELETE CASCADE |
| [`wallets`](#39-wallets) | `id` | [`wallet_transactions`](#310-wallet_transactions) | `wallet_id` | ON DELETE CASCADE |
| [`trips`](#37-trips) | `id` | [`wallet_transactions`](#310-wallet_transactions) | `trip_id` | ON DELETE SET NULL |
| [`trips`](#37-trips) | `id` | [`payroll_records`](#311-payroll_records) | `trip_id` | ON DELETE RESTRICT |
| [`drivers`](#34-drivers) | `id` | [`payroll_records`](#311-payroll_records) | `driver_id` | ON DELETE RESTRICT |
| [`companies`](#32-companies) | `id` | [`payroll_records`](#311-payroll_records) | `company_id` | ON DELETE RESTRICT |
| [`companies`](#32-companies) | `id` | [`monthly_statements`](#312-monthly_statements) | `company_id` | ON DELETE RESTRICT |
| [`monthly_statements`](#312-monthly_statements) | `id` | [`statement_trips`](#313-statement_trips) | `statement_id` | ON DELETE CASCADE |
| [`trips`](#37-trips) | `id` | [`statement_trips`](#313-statement_trips) | `trip_id` | ON DELETE RESTRICT |
| [`monthly_statements`](#312-monthly_statements) | `id` | [`statement_verifications`](#314-statement_verifications) | `statement_id` | ON DELETE CASCADE |
| [`users`](#31-users) | `id` | [`statement_verifications`](#314-statement_verifications) | `verified_by` | ON DELETE RESTRICT |
| [`companies`](#32-companies) | `id` | [`expenses`](#315-expenses) | `company_id` | ON DELETE CASCADE |
| [`users`](#31-users) | `id` | [`expenses`](#315-expenses) | `created_by` | ON DELETE SET NULL |
| [`companies`](#32-companies) | `id` | [`payroll`](#316-payroll) | `company_id` | ON DELETE RESTRICT |
| [`users`](#31-users) | `id` | [`payroll`](#316-payroll) | `employee_id` | ON DELETE RESTRICT |
| [`companies`](#32-companies) | `id` | [`statements`](#317-statements) | `company_id` | ON DELETE RESTRICT |
| [`wallets`](#39-wallets) | `id` | [`statements`](#317-statements) | `wallet_id` | ON DELETE RESTRICT |
| [`companies`](#32-companies) | `id` | [`invoices`](#318-invoices) | `company_id` | ON DELETE RESTRICT |
| [`users`](#31-users) | `id` | [`invoices`](#318-invoices) | `customer_id` | ON DELETE SET NULL |
| [`invoices`](#318-invoices) | `id` | [`invoice_items`](#319-invoice_items) | `invoice_id` | ON DELETE CASCADE |

---

## 5. Indexes & Performance Considerations

1. `idx_users_company` (`company_id`): Fast retrieval of partner users associated with an enterprise company.
2. `idx_users_driver_phone_unique` (`RIGHT(REGEXP_REPLACE(phone, '\D', '', 'g'), 10)` WHERE `role = 'driver' AND phone IS NOT NULL`): Partial unique index enforcing strict phone number uniqueness across all drivers using normalized 10-digit mobile numbers.
3. `idx_users_admin_partner_email` (`LOWER(TRIM(email))` WHERE `role IN ('admin', 'partner') AND email IS NOT NULL`): Partial unique index enforcing strict case-insensitive email uniqueness for Admin and B2B Partner accounts.
4. `idx_users_phone` (`phone`): General lookup index for phone-based authentication and OTP workflows.
5. `idx_companies_email_unique` (`LOWER(TRIM(email))`): Unique index enforcing strict case-insensitive uniqueness for enterprise company emails during company onboarding and management.
6. `idx_otps_trip_purpose` (`trip_id`, `purpose`, `status`): Sub-millisecond lookup for active trip closing OTP validation.
7. `idx_otps_user_purpose` (`user_id`, `purpose`, `status`): Rapid authentication and phone OTP verification lookup.
8. `idx_orders_order_number` (`order_number`): Unique index for instant public order reference lookups.
9. `idx_orders_company_status_created` (`company_id`, `status`, `created_at DESC`): Fast filtering of active, completed, or cancelled orders on the B2B portal.
10. `idx_orders_rejected_by` (`rejected_by`): Quick audit lookup for orders rejected by specific admins.
11. `idx_orders_contact_phone` (`contact_phone`): Rapid partner and dispatch customer lookup by contact number.
12. `idx_trips_trip_number` (`trip_number`): Unique index for instant public trip reference code lookups.
13. `idx_trips_order_id` (`order_id`): Rapid join index connecting trips to parent service orders.
14. `idx_trips_driver_id` (`driver_id`): Fast indexing of trips assigned to specific drivers.
15. `idx_trips_driver_share` (`driver_share_amount`): Fast indexing for financial payout queries and revenue reporting.
16. `idx_trips_status` (`status`): Fast indexing for unassigned order dispatching queue.
17. `idx_trips_driver_status` (`driver_id`, `status`): Rapid querying of assigned/ongoing trips in the Driver App.
18. `idx_driver_availability_driver_date` (`driver_id`, `date`): Efficient calendar queries and scheduling conflicts detection.
19. `idx_driver_availability_status` (`status`): Filter drivers currently marked available for dispatching.
20. `idx_driver_documents_verification` (`driver_id`, `verification_status`): Real-time querying of pending vs approved compliance documents in the admin KYC review queue.
21. `idx_company_documents_company_id` (`company_id`): Fast retrieval of corporate compliance documentation.
22. `idx_unique_company_doc_type` (`company_id`, `document_type`): Enforces one active document upload per category per company.
23. `idx_postal_pincode_cache_state` (`state`): Geospatial querying and state-level pincode filtering.
24. `idx_refresh_tokens_user` (`user_id`): Fast retrieval and mass-revocation of active sessions for a user.
25. `idx_refresh_tokens_expires` (`expires_at`, `revoked`): High-throughput query index for session validation and expired token cleanup.
26. `idx_report_generation_logs_user` (`user_id`): Rapid audit lookup of reports exported per admin.
27. `idx_report_generation_logs_type` (`report_type`): Performance indexing for report type aggregation.
28. `idx_payroll_trip` (`trip_id`): Ensures fast idempotent checking during trip closure payout calculations.
29. `idx_monthly_statements_company_period` (`company_id`, `year`, `month`): Prevents duplicate statement generation for the same monthly billing period.

---

## 6. Data Integrity & Precision Rules

- **Role-Based Strict Uniqueness Rules (Migration 004)**:
  - **Driver Uniqueness**: Drivers are strictly uniquely identified by **mobile phone number** (`phone`). Driver `email` is optional, nullable, and not constrained by unique indexes. Application layer validates 10–15 digits and extracts the normalized 10-digit sequence for conflict lookup; database layer enforces uniqueness via `idx_users_driver_phone_unique`. Duplicate phone registration throws `409 ConflictException` (`DRIVER_PHONE_EXISTS`).
  - **Admin & Partner Uniqueness**: Admins and B2B Partners authenticate via email and are strictly constrained to unique emails via `idx_users_admin_partner_email`.
  - **Admin Company Creation Uniqueness**: Companies created by administrators require a mandatory corporate email (`companies.email NOT NULL`), enforced with case-insensitive uniqueness via `idx_companies_email_unique`. Duplicate company email registration throws `409 ConflictException` (`COMPANY_EMAIL_EXISTS`).
- **OTP Security Rules**: OTPs expire automatically after 10 minutes (`expires_at < NOW()`). A maximum of 3 failed attempts is allowed (`attempts >= 3` transitions status to `expired`).
- **Biometric & Completion Selfies**: Mandatory selfie storage URLs (`start_selfie_url`, `closure_selfie_url`) recorded on [`trips`](#37-trips) provide complete auditability for driver presence at pickup and drop-off.
- **Financial Precision**: All monetary values (`trip_amount`, `driver_amount`, `company_amount`, `balance`, `net_amount`) use `DECIMAL(10,2)` or `DECIMAL(12,2)` to prevent floating-point rounding errors.
- **Atomic DB Transactions**: Trip closing operations use PostgreSQL row locking (`SELECT FOR UPDATE`) on [`trips`](#37-trips), [`otps`](#33-otps), and [`wallets`](#39-wallets) to prevent concurrent double-crediting.

