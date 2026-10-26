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

The HireD database consists of **21 relational tables (collections)** designed to manage user authentication, B2B enterprise client accounts, driver onboarding compliance, driver availability calendar slots, transport order intake, real-time trip execution with selfie verification, operational expense logging, report generation audit logs, driver wallet balances, financial payroll settlements, month-end corporate invoicing with mandatory dual-admin verifications, and secure **OTP verification management**.

> **Schema Updates**:
> - **Migration 004 (Strict Auth Uniqueness Validation)**: Decoupled driver and company uniqueness rules. For **Drivers**, the primary unique key is strictly the **mobile phone number** (normalized 10-digit uniqueness; driver email is optional/nullable and does not block registration). For **Admins & Partners**, the unique key is strictly **email**. For **Admin Company Creation**, the company **email** is strictly required (`NOT NULL`) and globally unique.
> - **Migration 001**: The legacy junction table `company_users` has been removed in favor of a direct `company_id` foreign key on `users`. A dedicated `otps` table has been created for secure OTP lifecycle management.
> - **Migration 004**: Adds driver availability calendar scheduling, report generation tracking, audit rejections, and dynamic trip lifecycle fields (unassigned trips & selfies).

---

## 2. Purpose of Each Collection / Table

Below is an exhaustive summary table followed by detailed purpose descriptions for every database collection / table in the HireD ecosystem.

### Summary Matrix: Collection / Table Purposes

| Collection / Table | Primary Business Purpose | Primary Data Producer | Key Consumers | Related Collections |
|---|---|---|---|---|
| [`users`](#31-users) | Central identity & authentication store for all system actors (Admin, Partner, Driver). Strictly keyed by `phone` for Drivers and by `email` for Admins/Partners. Direct link to B2B company via `company_id`. | Auth Service / Signup | Auth, Admin, B2B, Mobile App | [`companies`](#32-companies), [`drivers`](#34-drivers), [`otps`](#33-otps), [`statement_verifications`](#314-statement_verifications), [`orders`](#36-orders) |
| [`companies`](#32-companies) | B2B enterprise client profiles & commercial revenue-split settings. Strictly keyed by unique company `email`. | Admin Portal | Companies Service, Payroll, Invoices | [`users`](#31-users), [`orders`](#36-orders), [`payroll_records`](#311-payroll_records), [`monthly_statements`](#312-monthly_statements) |
| [`otps`](#33-otps) | Secure storage, attempt tracking, and expiration lifecycle management for numeric 6-digit OTP codes. | OTP Engine / Trips | Trips Module, Auth Module, Mobile App | [`users`](#31-users), [`trips`](#37-trips) |
| [`drivers`](#34-drivers) | Operational driver profile, vehicle details, and active status. | Driver App Onboarding | Admin Portal, Driver App, Trips | [`users`](#31-users), [`driver_documents`](#35-driver_documents), [`driver_availability`](#320-driver_availability), [`trips`](#37-trips), [`wallets`](#39-wallets) |
| [`driver_documents`](#35-driver_documents) | Onboarding compliance docs (License, Aadhaar, PAN, PCC) & verification state. | Driver App Uploads | Admin Verification Service | [`drivers`](#34-drivers) |
| [`driver_availability`](#320-driver_availability) | Driver availability calendar schedule & working shift slot reservations. | Driver App / Admin | Dispatch Planner, Admin Portal | [`drivers`](#34-drivers) |
| [`orders`](#36-orders) | B2B transport service orders intake ledger, contact details, estimations & status pipeline. | B2B Portal / Admin | Orders Module, Trips Module | [`companies`](#32-companies), [`trips`](#37-trips), [`users`](#31-users) |
| [`trips`](#37-trips) | Active & unassigned trip execution ledger, dynamic driver assignment, selfies, and OTP verification records. | Admin (Order Acceptance) | Driver App, B2B Tracker, Wallet | [`orders`](#36-orders), [`drivers`](#34-drivers), [`otps`](#33-otps), [`trip_expenses`](#38-trip_expenses), [`payroll_records`](#311-payroll_records) |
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
- **Purpose**: Consolidated month-end billing invoice statements for B2B partner companies, aggregating total trips, base amounts, incurred expenses, net payable totals, and approval status (`draft`, `pending_second_verification`, `verified`, `sent`).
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
Stores B2B Partner companies and their revenue sharing rules.
- `id` (SERIAL PRIMARY KEY): Unique company identifier.
- `name` (VARCHAR NOT NULL): Company legal/operating name.
- `contact_name` (VARCHAR): Primary contact person name.
- `email` (VARCHAR NOT NULL UNIQUE): Primary corporate contact email (strictly required and unique across companies, enforced via index `idx_companies_email_unique`).
- `phone` (VARCHAR): Primary contact phone.
- `address` (TEXT): Physical business address.
- `status` (VARCHAR NOT NULL DEFAULT 'active'): Company status (`active`, `inactive`).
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
Stores driver profiles linked to user accounts.
- `id` (SERIAL PRIMARY KEY): Unique driver identifier.
- `user_id` (INTEGER NOT NULL UNIQUE REFERENCES [`users(id)`](#31-users) ON DELETE CASCADE): Foreign Key to user account.
- `date_of_birth` (DATE): Date of birth.
- `license_number` (VARCHAR): Driving license number.
- `license_expiry` (DATE): Driving license expiration date.
- `license_type` (VARCHAR NOT NULL DEFAULT 'car'): Type / category of driving license held by driver (`bike`, `car`, `heavy_vehicle`, `three_wheeler`).
- `profile_photo_url` (VARCHAR(500)): Profile face selfie / live identity photo URL captured during driver onboarding.
- `status` (VARCHAR NOT NULL DEFAULT 'pending'): Driver status (`active`, `inactive`, `blocked`, `pending`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Driver creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Driver update timestamp.

### 3.5 `driver_documents`
Stores driver document uploads during onboarding and verification updates.
- `id` (SERIAL PRIMARY KEY): Unique document identifier.
- `driver_id` (INTEGER NOT NULL REFERENCES [`drivers(id)`](#34-drivers) ON DELETE CASCADE): Foreign Key to driver.
- `document_type` (VARCHAR NOT NULL): Document type (`license`, `identity`, `selfie`).
- `document_url` (VARCHAR NOT NULL): File URL / storage path.
- `expiry_date` (DATE): Document expiration date.
- `verification_status` (VARCHAR NOT NULL DEFAULT 'pending'): Status (`pending`, `verified`, `rejected`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Upload timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.6 `orders`
Stores service orders placed by B2B partners or logged by Admin.
- `id` (SERIAL PRIMARY KEY): Unique order identifier.
- `company_id` (INTEGER NOT NULL REFERENCES [`companies(id)`](#32-companies) ON DELETE RESTRICT): Foreign Key to company.
- `pickup_location` (TEXT NOT NULL): Pickup address & instructions.
- `drop_location` (TEXT NOT NULL): Destination drop address.
- `requested_date` (DATE NOT NULL): Date for requested service.
- `requested_time` (TIME NOT NULL): Requested time for service.
- `vehicle_type` (VARCHAR): Requested vehicle category.
- `passenger_count` (INTEGER DEFAULT 1): Estimated passenger count.
- `estimated_amount` (DECIMAL(10,2)): Estimated order fare.
- `contact_person` (VARCHAR(255)): On-site contact person for order coordination.
- `contact_phone` (VARCHAR(50)): Pickup contact phone number.
- `receiver_phone` (VARCHAR(50)): Receiver contact phone number at destination.
- `estimated_duration_minutes` (INTEGER): Estimated trip duration in minutes.
- `estimated_distance_km` (DECIMAL(6,2)): Estimated trip distance in kilometers.
- `status` (VARCHAR NOT NULL DEFAULT 'received'): Order status (`received`, `accepted`, `rejected`, `cancelled`).
- `rejection_reason` (TEXT): Reason recorded if rejected by Admin.
- `rejected_by` (BIGINT REFERENCES [`users(id)`](#31-users) ON DELETE SET NULL): Audit user ID of Admin rejecting order.
- `rejected_at` (TIMESTAMP): Audit timestamp when order was rejected.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Order timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 3.7 `trips`
Stores active, unassigned, ongoing, and closed trip records created when orders are accepted.
- `id` (SERIAL PRIMARY KEY): Unique trip identifier.
- `order_id` (INTEGER NOT NULL UNIQUE REFERENCES [`orders(id)`](#36-orders) ON DELETE RESTRICT): Foreign Key to order.
- `driver_id` (BIGINT REFERENCES [`drivers(id)`](#34-drivers) ON DELETE RESTRICT): Foreign Key to assigned driver (nullable to support unassigned trip pool awaiting dynamic assignment).
- `notes` (TEXT): Operational notes or driver assignment instructions.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Agreed trip price.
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
- `status` (VARCHAR NOT NULL DEFAULT 'draft'): Statement status (`draft`, `pending_second_verification`, `verified`, `sent`).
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
| [`companies`](#32-companies) | `id` | [`orders`](#36-orders) | `company_id` | ON DELETE RESTRICT |
| [`users`](#31-users) | `id` | [`orders`](#36-orders) | `rejected_by` | ON DELETE SET NULL |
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
8. `idx_orders_company_status` (`company_id`, `status`): Fast filtering of active/closed orders on the B2B portal.
9. `idx_orders_rejected_by` (`rejected_by`): Quick audit lookup for orders rejected by specific admins.
10. `idx_orders_contact_phone` (`contact_phone`): Rapid partner and dispatch customer lookup by contact number.
11. `idx_trips_status` (`status`): Fast indexing for unassigned order dispatching queue.
12. `idx_trips_driver_status` (`driver_id`, `status`): Rapid querying of assigned/ongoing trips in the Driver App.
13. `idx_driver_availability_driver_date` (`driver_id`, `date`): Efficient calendar queries and scheduling conflicts detection.
14. `idx_driver_availability_status` (`status`): Filter drivers currently marked available for dispatching.
15. `idx_report_generation_logs_user` (`user_id`): Rapid audit lookup of reports exported per admin.
16. `idx_report_generation_logs_type` (`report_type`): Performance indexing for report type aggregation.
17. `idx_payroll_trip` (`trip_id`): Ensures fast idempotent checking during trip closure payout calculations.
18. `idx_monthly_statements_company_period` (`company_id`, `year`, `month`): Prevents duplicate statement generation for the same monthly billing period.

---

## 6. Data Integrity & Precision Rules

- **Role-Based Strict Uniqueness Rules (Migration 004)**:
  - **Driver Uniqueness**: Drivers are strictly uniquely identified by **mobile phone number** (`phone`). Driver `email` is optional, nullable, and not constrained by unique indexes. Application layer validates 10â€“15 digits and extracts the normalized 10-digit sequence for conflict lookup; database layer enforces uniqueness via `idx_users_driver_phone_unique`. Duplicate phone registration throws `409 ConflictException` (`DRIVER_PHONE_EXISTS`).
  - **Admin & Partner Uniqueness**: Admins and B2B Partners authenticate via email and are strictly constrained to unique emails via `idx_users_admin_partner_email`.
  - **Admin Company Creation Uniqueness**: Companies created by administrators require a mandatory corporate email (`companies.email NOT NULL`), enforced with case-insensitive uniqueness via `idx_companies_email_unique`. Duplicate company email registration throws `409 ConflictException` (`COMPANY_EMAIL_EXISTS`).
- **OTP Security Rules**: OTPs expire automatically after 10 minutes (`expires_at < NOW()`). A maximum of 3 failed attempts is allowed (`attempts >= 3` transitions status to `expired`).
- **Biometric & Completion Selfies**: Mandatory selfie storage URLs (`start_selfie_url`, `closure_selfie_url`) recorded on [`trips`](#37-trips) provide complete auditability for driver presence at pickup and drop-off.
- **Financial Precision**: All monetary values (`trip_amount`, `driver_amount`, `company_amount`, `balance`, `net_amount`) use `DECIMAL(10,2)` or `DECIMAL(12,2)` to prevent floating-point rounding errors.
- **Atomic DB Transactions**: Trip closing operations use PostgreSQL row locking (`SELECT FOR UPDATE`) on [`trips`](#37-trips), [`otps`](#33-otps), and [`wallets`](#39-wallets) to prevent concurrent double-crediting.

