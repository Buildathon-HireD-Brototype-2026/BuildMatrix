-- Migration 029: Complex Reference Codes for Statements and Invoices
-- Aligns Statements and Invoices with Orders (ORD-XXXXXX) and Trips (TRP-XXXXXX)
-- Introduces unguessable, human-friendly public reference codes.

-- 1. Add statement_number column to monthly_statements
ALTER TABLE monthly_statements
  ADD COLUMN IF NOT EXISTS statement_number VARCHAR(30) UNIQUE;

-- 2. Backfill existing monthly_statements with unguessable reference codes (e.g. STM-2026-B74D45)
UPDATE monthly_statements
   SET statement_number = CONCAT('STM-', year::text, '-', UPPER(SUBSTRING(MD5(CONCAT(id::text, '-hired-stmt-salt-', month::text)), 1, 6)))
 WHERE statement_number IS NULL;

-- 3. Backfill sequential invoices (INV-YYYY-XXXX) with complex unguessable codes (e.g. INV-2026-F21A5D)
UPDATE invoices
   SET invoice_number = CONCAT('INV-', EXTRACT(YEAR FROM issue_date)::text, '-', UPPER(SUBSTRING(MD5(CONCAT(id::text, '-hired-inv-salt-', invoice_number)), 1, 6)))
 WHERE invoice_number ~ '^INV-\d{4}-\d{4}$';

-- 4. Create unique index for high-performance lookups
CREATE UNIQUE INDEX IF NOT EXISTS idx_monthly_statements_statement_number ON monthly_statements(statement_number);
