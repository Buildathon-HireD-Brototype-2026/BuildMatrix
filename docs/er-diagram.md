# HireD Entity Relationship (ER) Diagram

This document illustrates the entities, primary keys, foreign keys, and cardinalities across the HireD Transportation Management System database.

---

## 🔗 Documentation Links

- [Root Project README](../README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/README.md))
- [Backend NestJS API README](../backend/README.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/backend/README.md))
- [Database Documentation (Collection & Table Purposes)](database.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/database.md))
- [Architecture & System Design Document](architecture.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/architecture.md))
- [Naming Conventions Document](naming-conventions.md) ([file link](file:///c:/Users/user/OneDrive/Desktop/BuildMatrix/docs/naming-conventions.md))

---

```mermaid
erDiagram
    companies ||--o{ users : ""
    users ||--o| drivers : ""
    users ||--o{ otps : ""
    users ||--o{ refresh_tokens : ""
    trips ||--o{ otps : ""
    companies ||--o{ company_documents : ""
    drivers ||--o{ driver_documents : ""
    companies ||--o{ orders : ""
    users ||--o{ orders : "rejected_by"
    users ||--o{ orders : "cancelled_by"
    users ||--o{ drivers : "reviewed_by"
    orders ||--o| trips : ""
    drivers ||--o{ trips : ""
    drivers ||--o{ driver_availability : ""
    users ||--o{ report_generation_logs : ""
    trips ||--o{ trip_expenses : ""
    drivers ||--o| wallets : ""
    wallets ||--o{ wallet_transactions : ""
    trips ||--o| wallet_transactions : ""
    trips ||--o| payroll_records : ""
    drivers ||--o{ payroll_records : ""
    companies ||--o{ payroll_records : ""
    companies ||--o{ monthly_statements : ""
    monthly_statements ||--o{ statement_trips : ""
    trips ||--o{ statement_trips : ""
    monthly_statements ||--o{ statement_verifications : ""
    users ||--o{ statement_verifications : ""
    companies ||--o{ expenses : ""
    users ||--o{ expenses : ""
    companies ||--o{ payroll : ""
    users ||--o{ payroll : ""
    companies ||--o| wallets : ""
    companies ||--o{ statements : ""
    wallets ||--o{ statements : ""
    companies ||--o{ invoices : ""
    users ||--o{ invoices : ""
    invoices ||--o{ invoice_items : ""

    users {
        bigint id PK
        bigint company_id FK
        varchar name
        varchar email UK
        varchar phone UK
        varchar password_hash
        varchar role
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    companies {
        bigint id PK
        varchar name
        varchar contact_name
        varchar email UK
        varchar phone
        text address
        varchar status
        decimal driver_share_percent
        decimal company_share_percent
        timestamp created_at
        timestamp updated_at
    }

    company_documents {
        bigint id PK
        bigint company_id FK
        varchar document_type
        varchar document_url
        varchar original_filename
        varchar stored_filename
        varchar mime_type
        integer file_size
        date expiry_date
        varchar verification_status
        text notes
        timestamp created_at
        timestamp updated_at
    }

    otps {
        bigint id PK
        bigint user_id FK
        bigint trip_id FK
        varchar otp_code
        varchar purpose
        varchar status
        integer attempts
        timestamp expires_at
        timestamp created_at
        timestamp verified_at
    }

    drivers {
        bigint id PK
        bigint user_id FK, UK
        date date_of_birth
        varchar gender
        varchar license_number
        date license_expiry
        varchar license_type
        varchar profile_photo_url
        varchar selfie_url
        text address
        varchar pincode
        varchar city
        varchar district
        varchar state
        varchar nominee_name
        varchar nominee_relation
        date nominee_dob
        varchar nominee_id_type
        varchar nominee_id_number
        varchar nominee_id_url
        varchar nominee_phone
        text expo_push_token
        integer kyc_current_step
        timestamp submitted_at
        timestamp reviewed_at
        bigint reviewed_by FK
        text rejection_reason
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    driver_documents {
        bigint id PK
        bigint driver_id FK
        varchar document_type
        varchar document_url
        varchar back_document_url
        varchar document_number
        date issue_date
        date expiry_date
        varchar verification_status
        text rejection_note
        varchar original_filename
        varchar stored_filename
        varchar mime_type
        integer file_size
        timestamp created_at
        timestamp updated_at
    }

    orders {
        bigint id PK
        varchar order_number UK
        bigint company_id FK
        text pickup_location
        text drop_location
        date requested_date
        time requested_time
        timestamp scheduled_at
        varchar vehicle_type
        decimal estimated_amount
        varchar contact_person
        varchar contact_phone
        text notes
        integer estimated_duration_minutes
        decimal estimated_distance_km
        varchar status
        text rejection_reason
        bigint rejected_by FK
        timestamp rejected_at
        timestamp cancelled_at
        bigint cancelled_by FK
        text cancellation_reason
        timestamp created_at
        timestamp updated_at
    }

    trips {
        bigint id PK
        varchar trip_number UK
        bigint order_id FK, UK
        bigint driver_id FK
        text notes
        decimal trip_amount
        varchar driver_name
        varchar driver_phone
        varchar driver_license_number
        date driver_license_expiry
        text driver_address
        jsonb driver_snapshot
        varchar company_name
        varchar company_phone
        varchar company_email
        text company_address
        decimal driver_share_percent
        decimal company_share_percent
        decimal driver_share_amount
        decimal company_share_amount
        jsonb company_snapshot
        varchar closing_otp
        timestamp start_time
        timestamp end_time
        varchar start_selfie_url
        varchar closure_selfie_url
        timestamp eta
        integer estimated_duration_minutes
        decimal estimated_distance_km
        varchar status
        varchar payment_method
        varchar external_transaction_id
        timestamp settled_at
        timestamp created_at
        timestamp updated_at
    }

    trip_expenses {
        bigint id PK
        bigint trip_id FK
        varchar expense_type
        decimal amount
        text description
        varchar receipt_url
        timestamp created_at
    }

    expenses {
        bigint id PK
        bigint company_id FK
        varchar category
        decimal amount
        text description
        date expense_date
        varchar payment_method
        bigint created_by FK
        timestamp created_at
        timestamp updated_at
    }

    wallets {
        bigint id PK
        bigint company_id FK, UK
        bigint driver_id FK, UK
        decimal balance
        varchar currency
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    wallet_transactions {
        bigint id PK
        bigint wallet_id FK
        bigint trip_id FK
        varchar transaction_type
        decimal amount
        decimal balance_after
        varchar reference_id
        text description
        timestamp created_at
    }

    payroll_records {
        bigint id PK
        bigint trip_id FK, UK
        bigint driver_id FK
        bigint company_id FK
        decimal trip_amount
        decimal applied_rate
        decimal driver_amount
        decimal company_amount
        decimal total_amount
        varchar payment_status
        varchar payout_status
        timestamp created_at
        timestamp updated_at
    }

    payroll {
        bigint id PK
        bigint company_id FK
        bigint employee_id FK
        decimal basic_salary
        decimal allowances
        decimal deductions
        decimal net_salary
        varchar payroll_month
        varchar payment_status
        timestamp payment_date
        timestamp created_at
        timestamp updated_at
    }

    statements {
        bigint id PK
        bigint company_id FK
        bigint wallet_id FK
        date start_date
        date end_date
        decimal opening_balance
        decimal total_credits
        decimal total_debits
        decimal closing_balance
        timestamp generated_at
    }

    monthly_statements {
        bigint id PK
        bigint company_id FK
        integer month
        integer year
        integer total_trips
        decimal total_amount
        decimal total_expenses
        decimal net_amount
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    statement_trips {
        bigint id PK
        bigint statement_id FK
        bigint trip_id FK
        decimal trip_amount
    }

    statement_verifications {
        bigint id PK
        bigint statement_id FK
        bigint verified_by FK
        varchar status
        text comments
        timestamp verified_at
    }

    invoices {
        bigint id PK
        bigint company_id FK
        varchar invoice_number UK
        bigint customer_id FK
        date issue_date
        date due_date
        decimal subtotal
        decimal tax_amount
        decimal discount
        decimal total_amount
        varchar payment_status
        timestamp created_at
        timestamp updated_at
    }

    invoice_items {
        bigint id PK
        bigint invoice_id FK
        text description
        decimal quantity
        decimal unit_price
        decimal amount
        timestamp created_at
    }

    driver_availability {
        bigint id PK
        bigint driver_id FK
        date date
        time start_time
        time end_time
        varchar status
        text notes
        timestamp created_at
        timestamp updated_at
    }

    postal_pincode_cache {
        varchar pincode PK
        varchar state
        varchar district
        jsonb localities
        varchar source
        timestamp created_at
        timestamp updated_at
    }

    system_settings {
        varchar key PK
        text value
        text description
        timestamp updated_at
    }

    refresh_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash
        varchar ip_address
        text user_agent
        timestamp expires_at
        boolean revoked
        timestamp created_at
        timestamp updated_at
    }

    report_generation_logs {
        bigint id PK
        bigint user_id FK
        varchar report_type
        varchar format
        jsonb parameters
        varchar file_url
        varchar status
        timestamp generated_at
    }
```

---

## 🔑 Strict Role-Based Uniqueness Rules (Migration 004)

The database schema implements strict role-based uniqueness constraints:

1. **Drivers (`users.role = 'driver'`)**:
   - **Unique Key**: Strictly the mobile `phone` number (enforced via partial unique index `idx_users_driver_phone_unique` on normalized 10 digits).
   - **Email**: Optional and nullable (`users.email DROP NOT NULL`). Driver email does not block registration.
2. **Admins & B2B Partners (`users.role IN ('admin', 'partner')`)**:
   - **Unique Key**: Strictly the corporate `email` address (enforced via partial unique index `idx_users_admin_partner_email`).
3. **Companies (Admin Company Creation - `companies`)**:
   - **Unique Key**: Strictly the company `email` address (`companies.email NOT NULL`, enforced via unique index `idx_companies_email_unique`). Duplicate company email creation throws a `409 ConflictException`.
