-- Migration 032: Enforce mandatory company split and 100% sum check constraint
-- PRD Section 5.2 (Requirement A-10) and Section 5.4

-- 1. Ensure all existing company records have valid non-null splits summing to 100
UPDATE companies
SET platform_share_percent = COALESCE(company_share_percent, 100.00 - driver_share_percent)
WHERE platform_share_percent IS NULL OR (driver_share_percent + platform_share_percent != 100.00);

UPDATE companies
SET company_share_percent = COALESCE(platform_share_percent, 100.00 - driver_share_percent)
WHERE company_share_percent IS NULL OR (driver_share_percent + company_share_percent != 100.00);

-- 2. Enforce NOT NULL on both columns
ALTER TABLE companies 
ALTER COLUMN driver_share_percent SET NOT NULL,
ALTER COLUMN platform_share_percent SET NOT NULL;

-- 3. Add CHECK constraint verifying driver_share_percent + platform_share_percent = 100.00
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_company_split_sum_100'
  ) THEN
    ALTER TABLE companies
    ADD CONSTRAINT chk_company_split_sum_100 
    CHECK (driver_share_percent + platform_share_percent = 100.00);
  END IF;
END $$;
