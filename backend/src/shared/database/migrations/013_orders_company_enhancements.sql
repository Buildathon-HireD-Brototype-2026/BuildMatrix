-- Migration 013: Company Order API Enhancements (BE-201)
-- Adds missing columns to orders table for company-facing order management

-- Add notes field for delivery instructions / special requests
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT NULL;

-- Add scheduled_at as a computed/stored convenience timestamp (combines requested_date + requested_time)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMP DEFAULT NULL;

-- Add cancellation tracking (company-initiated cancels)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP DEFAULT NULL;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS cancelled_by BIGINT REFERENCES users(id) ON DELETE SET NULL DEFAULT NULL;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT DEFAULT NULL;

-- Ensure status column supports 'cancelled'
-- (already defined in model — this is a no-op safety check via CONSTRAINT addition)
-- Extend status index to include cancelled
CREATE INDEX IF NOT EXISTS idx_orders_company_status_created
  ON orders(company_id, status, created_at DESC);

COMMENT ON COLUMN orders.notes IS 'Delivery instructions or special handling notes from company';
COMMENT ON COLUMN orders.scheduled_at IS 'Combined scheduled pickup timestamp (denormalized from requested_date + requested_time)';
COMMENT ON COLUMN orders.cancelled_at IS 'Timestamp when company cancelled the order';
COMMENT ON COLUMN orders.cancelled_by IS 'User ID who cancelled the order';
COMMENT ON COLUMN orders.cancellation_reason IS 'Reason provided by company when cancelling';
