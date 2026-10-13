-- Migration 009: Company Lifecycle Status Enhancement
-- Updates default status to 'onboarding' and ensures status column supports lifecycle transitions

ALTER TABLE companies ALTER COLUMN status SET DEFAULT 'onboarding';

-- Performance index for company status filtering
CREATE INDEX IF NOT EXISTS idx_companies_status ON companies(status);
