-- Migration 025: Add statement financial breakdowns (Issue #63)
-- PRD Section 5.4 & Technical Guidelines Section 26:
-- Persists total_driver_share and total_platform_share on monthly_statements
-- and trip-wise applied_rate, driver_share_amount, platform_share_amount on statement_trips.

-- 1. Add aggregated split totals to monthly_statements
ALTER TABLE monthly_statements 
ADD COLUMN IF NOT EXISTS total_driver_share DECIMAL(12,2) NOT NULL DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS total_platform_share DECIMAL(12,2) NOT NULL DEFAULT 0.00;

-- 2. Add trip-wise historical rates to statement_trips junction
ALTER TABLE statement_trips 
ADD COLUMN IF NOT EXISTS applied_rate DECIMAL(5,2) DEFAULT 30.00,
ADD COLUMN IF NOT EXISTS driver_share_amount DECIMAL(10,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS platform_share_amount DECIMAL(10,2) DEFAULT 0.00;

-- 3. Comments for documentation and audit clarity
COMMENT ON COLUMN monthly_statements.total_driver_share IS 'Sum of driver payout earnings across all consolidated trips';
COMMENT ON COLUMN monthly_statements.total_platform_share IS 'Sum of platform commission margins across all consolidated trips';
COMMENT ON COLUMN statement_trips.applied_rate IS 'Historical driver payout commission percentage applied to this trip';
COMMENT ON COLUMN statement_trips.driver_share_amount IS 'Calculated driver payout share snapshot for this trip';
COMMENT ON COLUMN statement_trips.platform_share_amount IS 'Calculated platform commission margin snapshot for this trip';

-- 4. Index for query efficiency
CREATE INDEX IF NOT EXISTS idx_statement_trips_statement_id ON statement_trips(statement_id);
CREATE INDEX IF NOT EXISTS idx_statement_trips_trip_id ON statement_trips(trip_id);
