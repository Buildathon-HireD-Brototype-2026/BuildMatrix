# HireD Entity Relationship (ER) Diagram

The diagram below illustrates the entities, primary keys, foreign keys, and cardinalities across the HireD Transportation Management System database.

```mermaid
erDiagram
    users ||--o{ company_users : "belongs to"
    companies ||--o{ company_users : "has users"
    users ||--o| drivers : "profile for"
    drivers ||--o{ driver_documents : "uploads"
    companies ||--o{ orders : "places"
    orders ||--o| trips : "converts to"
    drivers ||--o{ trips : "assigned to"
    trips ||--o{ trip_expenses : "incurs"
    drivers ||--o| wallets : "owns"
    wallets ||--o{ wallet_transactions : "logs"
    trips ||--o| wallet_transactions : "generates credit"
    trips ||--o| payroll_records : "calculates"
    drivers ||--o{ payroll_records : "earns"
    companies ||--o{ payroll_records : "records"
    companies ||--o{ monthly_statements : "billed via"
    monthly_statements ||--o{ statement_trips : "contains"
    trips ||--o{ statement_trips : "included in"
    monthly_statements ||--o{ statement_verifications : "approved by"
    users ||--o{ statement_verifications : "verifies"

    users {
        integer id PK
        varchar name
        varchar email UK
        varchar phone
        varchar password_hash
        varchar role
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    companies {
        integer id PK
        varchar name
        varchar contact_name
        varchar email
        varchar phone
        text address
        varchar status
        decimal driver_share_percent
        decimal company_share_percent
        timestamp created_at
        timestamp updated_at
    }

    company_users {
        integer id PK
        integer company_id FK
        integer user_id FK
        timestamp created_at
    }

    drivers {
        integer id PK
        integer user_id FK, UK
        date date_of_birth
        varchar license_number
        date license_expiry
        varchar vehicle_type
        varchar vehicle_number
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    driver_documents {
        integer id PK
        integer driver_id FK
        varchar document_type
        varchar document_url
        date expiry_date
        varchar verification_status
        timestamp created_at
        timestamp updated_at
    }

    orders {
        integer id PK
        integer company_id FK
        text pickup_location
        text drop_location
        date requested_date
        time requested_time
        varchar vehicle_type
        integer passenger_count
        decimal estimated_amount
        varchar status
        text rejection_reason
        timestamp created_at
        timestamp updated_at
    }

    trips {
        integer id PK
        integer order_id FK, UK
        integer driver_id FK
        text notes
        decimal trip_amount
        timestamp start_time
        timestamp end_time
        varchar start_otp
        varchar close_otp
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    trip_expenses {
        integer id PK
        integer trip_id FK
        varchar expense_type
        decimal amount
        text description
        varchar receipt_url
        timestamp created_at
    }

    wallets {
        integer id PK
        integer driver_id FK, UK
        decimal balance
        timestamp created_at
        timestamp updated_at
    }

    wallet_transactions {
        integer id PK
        integer wallet_id FK
        integer trip_id FK
        varchar transaction_type
        decimal amount
        text description
        timestamp created_at
    }

    payroll_records {
        integer id PK
        integer trip_id FK, UK
        integer driver_id FK
        integer company_id FK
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

    monthly_statements {
        integer id PK
        integer company_id FK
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
        integer id PK
        integer statement_id FK
        integer trip_id FK
        decimal trip_amount
    }

    statement_verifications {
        integer id PK
        integer statement_id FK
        integer verified_by FK
        varchar status
        text comments
        timestamp verified_at
    }
```
