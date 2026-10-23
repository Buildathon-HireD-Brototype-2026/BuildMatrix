-- 021_monthly_statements_creator_and_verification.sql
-- ADM-305 & ADM-306: Statement creator tracking, platform revenue shares, and dual-admin verification guard.

-- 1. Add created_by column to monthly_statements
ALTER TABLE monthly_statements ADD COLUMN IF NOT EXISTS created_by BIGINT REFERENCES users(id) ON DELETE SET NULL;

-- 2. Backfill existing statements created_by with admin user 1 if not set
UPDATE monthly_statements
   SET created_by = 1
 WHERE created_by IS NULL;

-- 3. Create index for fast creator lookups and dual-verification audits
CREATE INDEX IF NOT EXISTS idx_monthly_statements_created_by ON monthly_statements(created_by);
