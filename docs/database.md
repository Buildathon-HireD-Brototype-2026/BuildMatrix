# HireD Database Documentation

This document describes the relational database schema for the HireD Transportation Management System. The database uses PostgreSQL as the primary SQL storage engine.

## Table of Contents
1. [Overview](#overview)
2. [Tables & Schema Definitions](#tables--schema-definitions)
3. [Foreign Key Relationships](#foreign-key-relationships)
4. [Indexes & Performance Considerations](#indexes--performance-considerations)
5. [Data Integrity & Precision Rules](#data-integrity--precision-rules)

---

## 1. Overview

The HireD database consists of **14 relational tables** supporting user management, partner company configurations, driver onboarding & documents, order intake, trip execution, driver expenses, driver wallet balances & transaction logs, payroll records, and monthly invoice consolidation with two-person admin verifications.

---

## 2. Tables & Schema Definitions

### 2.1 `users`
Stores user accounts for Admins, B2B Partners, and Drivers.
- `id` (SERIAL PRIMARY KEY): Unique user identifier.
- `name` (VARCHAR NOT NULL): Full name of the user.
- `email` (VARCHAR NOT NULL UNIQUE): Unique email address used for login.
- `phone` (VARCHAR): Contact phone number.
- `password_hash` (VARCHAR NOT NULL): Password hash (Bcrypt).
- `role` (VARCHAR NOT NULL): User role (`admin`, `partner`, `driver`).
- `status` (VARCHAR NOT NULL DEFAULT 'active'): Account status (`active`, `blocked`, `pending`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Account creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Account update timestamp.

### 2.2 `companies`
Stores B2B Partner companies and their revenue sharing rules.
- `id` (SERIAL PRIMARY KEY): Unique company identifier.
- `name` (VARCHAR NOT NULL): Company legal/operating name.
- `contact_name` (VARCHAR): Primary contact person name.
- `email` (VARCHAR): Primary contact email.
- `phone` (VARCHAR): Primary contact phone.
- `address` (TEXT): Physical business address.
- `status` (VARCHAR NOT NULL DEFAULT 'active'): Company status (`active`, `inactive`).
- `driver_share_percent` (DECIMAL(5,2) NOT NULL DEFAULT 30.00): Driver payout share percentage (e.g. 30.00 for 30%).
- `company_share_percent` (DECIMAL(5,2) NOT NULL DEFAULT 70.00): Company share percentage (e.g. 70.00 for 70%).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Record creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Record update timestamp.

### 2.3 `company_users`
Maps B2B Partner users to their respective companies.
- `id` (SERIAL PRIMARY KEY): Unique relation identifier.
- `company_id` (INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE): FK to company.
- `user_id` (INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE): FK to user.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Association timestamp.

### 2.4 `drivers`
Stores driver profiles linked to user accounts.
- `id` (SERIAL PRIMARY KEY): Unique driver identifier.
- `user_id` (INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE): FK to user account.
- `date_of_birth` (DATE): Date of birth.
- `license_number` (VARCHAR): Driving license number.
- `license_expiry` (DATE): Driving license expiration date.
- `vehicle_type` (VARCHAR): Assigned or owned vehicle type (e.g., Sedan, SUV, Van, Truck).
- `vehicle_number` (VARCHAR): Registration number of vehicle.
- `status` (VARCHAR NOT NULL DEFAULT 'pending'): Driver status (`active`, `inactive`, `blocked`, `pending`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Driver creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Driver update timestamp.

### 2.5 `driver_documents`
Stores driver document uploads during onboarding and updates.
- `id` (SERIAL PRIMARY KEY): Unique document identifier.
- `driver_id` (INTEGER NOT NULL REFERENCES drivers(id) ON DELETE CASCADE): FK to driver.
- `document_type` (VARCHAR NOT NULL): Document type (`license`, `insurance`, `rc`, `identity`).
- `document_url` (VARCHAR NOT NULL): File URL / storage path.
- `expiry_date` (DATE): Document expiration date.
- `verification_status` (VARCHAR NOT NULL DEFAULT 'pending'): Status (`pending`, `verified`, `rejected`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Upload timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 2.6 `orders`
Stores service orders placed by B2B partners or logged by Admin on their behalf.
- `id` (SERIAL PRIMARY KEY): Unique order identifier.
- `company_id` (INTEGER NOT NULL REFERENCES companies(id) ON DELETE RESTRICT): FK to company.
- `pickup_location` (TEXT NOT NULL): Pickup address / instructions.
- `drop_location` (TEXT NOT NULL): Destination drop address.
- `requested_date` (DATE NOT NULL): Date for requested service.
- `requested_time` (TIME NOT NULL): Requested time for service.
- `vehicle_type` (VARCHAR): Requested vehicle category.
- `passenger_count` (INTEGER DEFAULT 1): Estimated passenger / passenger count.
- `estimated_amount` (DECIMAL(10,2)): Estimated order price.
- `status` (VARCHAR NOT NULL DEFAULT 'received'): Order status (`received`, `accepted`, `rejected`, `cancelled`).
- `rejection_reason` (TEXT): Optional reason recorded if rejected by Admin.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Order timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 2.7 `trips`
Stores active, ongoing, and closed trip records created when orders are accepted.
- `id` (SERIAL PRIMARY KEY): Unique trip identifier.
- `order_id` (INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT): FK to order.
- `driver_id` (INTEGER NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT): FK to assigned driver.
- `notes` (TEXT): Trip operational notes.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Final trip total price agreed/set by Admin.
- `start_time` (TIMESTAMP): Actual trip start timestamp.
- `end_time` (TIMESTAMP): Actual trip completion timestamp.
- `start_otp` (VARCHAR(6)): OTP code for trip start (optional/internal).
- `close_otp` (VARCHAR(6)): 6-digit numeric OTP generated for trip closing.
- `status` (VARCHAR NOT NULL DEFAULT 'assigned'): Status (`assigned`, `ongoing`, `completed`, `cancelled`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Trip creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 2.8 `trip_expenses`
Stores expenses logged by the driver during a trip prior to trip completion.
- `id` (SERIAL PRIMARY KEY): Unique expense identifier.
- `trip_id` (INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE): FK to trip.
- `expense_type` (VARCHAR NOT NULL): Expense classification (`toll`, `parking`, `fuel`, `other`).
- `amount` (DECIMAL(10,2) NOT NULL): Expense amount.
- `description` (TEXT): Description / note.
- `receipt_url` (VARCHAR): Receipt image URL / storage reference.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Expense logging timestamp.

### 2.9 `wallets`
Stores current wallet balances for drivers.
- `id` (SERIAL PRIMARY KEY): Unique wallet identifier.
- `driver_id` (INTEGER NOT NULL UNIQUE REFERENCES drivers(id) ON DELETE CASCADE): FK to driver.
- `balance` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Current wallet balance in INR.
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Wallet creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 2.10 `wallet_transactions`
Audit log of all credits and debits to driver wallets.
- `id` (SERIAL PRIMARY KEY): Unique transaction identifier.
- `wallet_id` (INTEGER NOT NULL REFERENCES wallets(id) ON DELETE CASCADE): FK to wallet.
- `trip_id` (INTEGER REFERENCES trips(id) ON DELETE SET NULL): FK to trip (null for manual adjustments).
- `transaction_type` (VARCHAR NOT NULL): Transaction type (`credit`, `debit`).
- `amount` (DECIMAL(10,2) NOT NULL): Transaction amount.
- `description` (TEXT): Transaction narrative (e.g., "Trip #101 payout share (30%)").
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Transaction timestamp.

### 2.11 `payroll_records`
Immutable financial payroll records produced upon trip completion.
- `id` (SERIAL PRIMARY KEY): Unique record identifier.
- `trip_id` (INTEGER NOT NULL UNIQUE REFERENCES trips(id) ON DELETE RESTRICT): FK to trip.
- `driver_id` (INTEGER NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT): FK to driver.
- `company_id` (INTEGER NOT NULL REFERENCES companies(id) ON DELETE RESTRICT): FK to company.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Total trip price.
- `applied_rate` (DECIMAL(5,2) NOT NULL): Driver percentage rate applied at close.
- `driver_amount` (DECIMAL(10,2) NOT NULL): Calculated driver payout amount.
- `company_amount` (DECIMAL(10,2) NOT NULL): Calculated company share amount.
- `total_amount` (DECIMAL(10,2) NOT NULL): Gross trip total (`driver_amount + company_amount`).
- `payment_status` (VARCHAR NOT NULL DEFAULT 'pending'): Payment state (`pending`, `paid`).
- `payout_status` (VARCHAR NOT NULL DEFAULT 'credited'): Wallet status (`pending`, `credited`, `processed`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 2.12 `monthly_statements`
Consolidated month-end invoices for B2B partner companies.
- `id` (SERIAL PRIMARY KEY): Unique statement identifier.
- `company_id` (INTEGER NOT NULL REFERENCES companies(id) ON DELETE RESTRICT): FK to company.
- `month` (INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12)): Calendar month (1-12).
- `year` (INTEGER NOT NULL): Calendar year (e.g., 2026).
- `total_trips` (INTEGER NOT NULL DEFAULT 0): Total closed trips count in statement.
- `total_amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Sum of trip amounts.
- `total_expenses` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Sum of trip expenses.
- `net_amount` (DECIMAL(12,2) NOT NULL DEFAULT 0.00): Net payable amount.
- `status` (VARCHAR NOT NULL DEFAULT 'draft'): Statement status (`draft`, `verified`, `sent`).
- `created_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Creation timestamp.
- `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Update timestamp.

### 2.13 `statement_trips`
Junction table mapping individual closed trips to a monthly statement.
- `id` (SERIAL PRIMARY KEY): Unique statement-trip line item identifier.
- `statement_id` (INTEGER NOT NULL REFERENCES monthly_statements(id) ON DELETE CASCADE): FK to statement.
- `trip_id` (INTEGER NOT NULL REFERENCES trips(id) ON DELETE RESTRICT): FK to trip.
- `trip_amount` (DECIMAL(10,2) NOT NULL): Snapshotted trip price.

### 2.14 `statement_verifications`
Audit record of admin approvals for monthly statements (requires 2 distinct admins).
- `id` (SERIAL PRIMARY KEY): Unique verification log identifier.
- `statement_id` (INTEGER NOT NULL REFERENCES monthly_statements(id) ON DELETE CASCADE): FK to statement.
- `verified_by` (INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT): FK to admin user.
- `status` (VARCHAR NOT NULL DEFAULT 'approved'): Action (`approved`, `rejected`).
- `comments` (TEXT): Verification notes / remarks.
- `verified_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP): Approval timestamp.

---

## 3. Foreign Key Relationships

| Parent Table | Parent Field | Child Table | Child Field | Constraint Type |
|---|---|---|---|---|
| `users` | `id` | `company_users` | `user_id` | ON DELETE CASCADE |
| `companies` | `id` | `company_users` | `company_id` | ON DELETE CASCADE |
| `users` | `id` | `drivers` | `user_id` | ON DELETE CASCADE |
| `drivers` | `id` | `driver_documents` | `driver_id` | ON DELETE CASCADE |
| `companies` | `id` | `orders` | `company_id` | ON DELETE RESTRICT |
| `orders` | `id` | `trips` | `order_id` | ON DELETE RESTRICT |
| `drivers` | `id` | `trips` | `driver_id` | ON DELETE RESTRICT |
| `trips` | `id` | `trip_expenses` | `trip_id` | ON DELETE CASCADE |
| `drivers` | `id` | `wallets` | `driver_id` | ON DELETE CASCADE |
| `wallets` | `id` | `wallet_transactions` | `wallet_id` | ON DELETE CASCADE |
| `trips` | `id` | `wallet_transactions` | `trip_id` | ON DELETE SET NULL |
| `trips` | `id` | `payroll_records` | `trip_id` | ON DELETE RESTRICT |
| `drivers` | `id` | `payroll_records` | `driver_id` | ON DELETE RESTRICT |
| `companies` | `id` | `payroll_records` | `company_id` | ON DELETE RESTRICT |
| `companies` | `id` | `monthly_statements` | `company_id` | ON DELETE RESTRICT |
| `monthly_statements` | `id` | `statement_trips` | `statement_id` | ON DELETE CASCADE |
| `trips` | `id` | `statement_trips` | `trip_id` | ON DELETE RESTRICT |
| `monthly_statements` | `id` | `statement_verifications` | `statement_id` | ON DELETE CASCADE |
| `users` | `id` | `statement_verifications` | `verified_by` | ON DELETE RESTRICT |

---

## 4. Indexes & Performance Considerations

1. `idx_orders_company_status` (`company_id`, `status`): Fast lookup for B2B portal orders list.
2. `idx_trips_driver_status` (`driver_id`, `status`): Rapid querying of active/assigned trips for drivers.
3. `idx_trips_order` (`order_id`): Quick 1-to-1 lookup from order to trip.
4. `idx_payroll_trip` (`trip_id`): Ensures fast idempotent verification during trip closure.
5. `idx_monthly_statements_company_period` (`company_id`, `year`, `month`): Prevents duplicate monthly statements for the same billing cycle.
6. `idx_statement_verifications_stmt_user` (`statement_id`, `verified_by`): Enforces unique admin verification per statement.

---

## 5. Data Integrity & Precision Rules

- All financial calculations (`trip_amount`, `driver_amount`, `company_amount`, `balance`) use `DECIMAL(10,2)` or `DECIMAL(12,2)` to prevent floating-point rounding errors.
- Driver shares use `DECIMAL(5,2)` storing percentages (e.g. 30.00 = 30.0%).
- Atomic DB transactions lock `trips` and `wallets` records during OTP trip close to guarantee single credit payout.
