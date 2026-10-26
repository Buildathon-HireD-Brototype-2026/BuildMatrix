-- Migration 023: Add order source column (PRD 1.4, 5.2, 6)
-- Distinguishes between orders placed directly by corporate clients via the B2B portal
-- and phone/WhatsApp bookings logged manually by platform administrators.

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'portal' 
CHECK (source IN ('portal', 'admin'));

CREATE INDEX IF NOT EXISTS idx_orders_source ON orders(source);

COMMENT ON COLUMN orders.source IS 'Origin channel of the booking: portal (B2B client self-service) or admin (manual Phone/WhatsApp booking)';
