-- BE-005: Strict Auth Uniqueness Validation Schema Migration
-- Objective:
-- 1. In case of drivers: The unique key is phone number, not email.
--    - Allow nullable email for drivers (DROP NOT NULL on users.email).
--    - Remove global unique constraint on users(email).
--    - Enforce unique email specifically for admin and partner/company roles.
--    - Enforce strict uniqueness on driver phone numbers (normalized 10-digit).
-- 2. In case of admin company creation: The unique field is email.
--    - Enforce NOT NULL and unique constraint on companies(email).

-- ============================================================================
-- 1. USERS TABLE MODIFICATIONS (DRIVERS vs ADMIN/PARTNER)
-- ============================================================================

-- A. Allow email to be optional/nullable for drivers
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- B. Drop legacy blanket unique constraint on users.email if exists
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;

-- C. Enforce unique email strictly for Admin and Company/Partner users
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_admin_partner_email 
ON users (LOWER(TRIM(email))) 
WHERE role IN ('admin', 'partner') AND email IS NOT NULL;

-- D. Enforce strict phone number uniqueness for Drivers (using normalized last 10 digits)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_driver_phone_unique 
ON users (RIGHT(REGEXP_REPLACE(phone, '\D', '', 'g'), 10)) 
WHERE role = 'driver' AND phone IS NOT NULL;

-- E. General index on phone for fast lookup
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);


-- ============================================================================
-- 2. COMPANIES TABLE MODIFICATIONS (ADMIN COMPANY CREATION STRICT EMAIL)
-- ============================================================================

-- A. Clean up duplicate unreferenced company entries before creating unique index
DELETE FROM companies 
WHERE id NOT IN (
    SELECT MIN(id) 
    FROM companies 
    GROUP BY LOWER(TRIM(email))
)
AND id NOT IN (SELECT DISTINCT company_id FROM users WHERE company_id IS NOT NULL)
AND id NOT IN (SELECT DISTINCT company_id FROM orders WHERE company_id IS NOT NULL);

-- Disambiguate any remaining referenced duplicates if any
UPDATE companies c
SET email = regexp_replace(email, '@', '+' || id || '@')
WHERE id NOT IN (
    SELECT MIN(id) FROM companies GROUP BY LOWER(TRIM(email))
);

-- B. Backfill any legacy empty/null company emails before enforcing NOT NULL
UPDATE companies 
SET email = 'company_' || id || '@hired.local' 
WHERE email IS NULL OR TRIM(email) = '';

-- C. Enforce NOT NULL on company email
ALTER TABLE companies ALTER COLUMN email SET NOT NULL;

-- D. Enforce strict case-insensitive uniqueness on company email
CREATE UNIQUE INDEX IF NOT EXISTS idx_companies_email_unique 
ON companies (LOWER(TRIM(email)));
