-- Migration 015: Public Reference Codes for Orders and Trips
-- Adds human-friendly, unguessable public reference codes (e.g. ORD-9K2M4X, TRP-7B3P1Q)
-- Keeps internal BIGINT primary keys for foreign key performance.

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS order_number VARCHAR(20) UNIQUE;

ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS trip_number VARCHAR(20) UNIQUE;

-- Backfill existing orders with unique reference codes
UPDATE orders
SET order_number = CONCAT('ORD-', UPPER(SUBSTRING(MD5(CONCAT(id::text, '-hired-order-salt')), 1, 6)))
WHERE order_number IS NULL;

-- Backfill existing trips with unique reference codes
UPDATE trips
SET trip_number = CONCAT('TRP-', UPPER(SUBSTRING(MD5(CONCAT(id::text, '-hired-trip-salt')), 1, 6)))
WHERE trip_number IS NULL;

-- Ensure non-null after backfill
ALTER TABLE orders ALTER COLUMN order_number SET NOT NULL;
ALTER TABLE trips ALTER COLUMN trip_number SET NOT NULL;

-- Unique indexes for ultra-fast reference code lookups
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_trip_number ON trips(trip_number);
