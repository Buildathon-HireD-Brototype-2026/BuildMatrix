-- 018_platform_shares_and_payroll_schema.sql
-- Aligns company revenue share naming to platform share across companies, trips, and payroll_records.
-- Represents the HireD platform's retained commission margin.

-- 1. Companies table: Add platform_share_percent and backfill
ALTER TABLE companies ADD COLUMN IF NOT EXISTS platform_share_percent DECIMAL(5,2) DEFAULT 70.00;
UPDATE companies 
   SET platform_share_percent = COALESCE(company_share_percent, 70.00)
 WHERE platform_share_percent IS NULL;

-- 2. Trips table: Add platform_share_percent and platform_share_amount and backfill
ALTER TABLE trips ADD COLUMN IF NOT EXISTS platform_share_percent DECIMAL(5,2) DEFAULT 70.00;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS platform_share_amount DECIMAL(10,2);
UPDATE trips
   SET platform_share_percent = COALESCE(company_share_percent, 70.00)
 WHERE platform_share_percent IS NULL;
UPDATE trips
   SET platform_share_amount = company_share_amount
 WHERE platform_share_amount IS NULL AND company_share_amount IS NOT NULL;

-- 3. Payroll Records table: Add platform_amount and backfill
ALTER TABLE payroll_records ADD COLUMN IF NOT EXISTS platform_amount DECIMAL(10,2);
UPDATE payroll_records
   SET platform_amount = company_amount
 WHERE platform_amount IS NULL AND company_amount IS NOT NULL;
