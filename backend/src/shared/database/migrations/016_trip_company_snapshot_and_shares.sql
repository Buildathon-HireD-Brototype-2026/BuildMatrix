-- 016_trip_company_snapshot_and_shares.sql
-- Stores an immutable historical snapshot of company credentials and share rights at the time of trip creation.
-- Preserves company name, phone, email, address, driver_share_percent, company_share_percent, driver_share_amount, company_share_amount, and structured snapshot metadata.

-- 1. Add company snapshot and financial share columns to trips table
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_phone VARCHAR(50);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_email VARCHAR(255);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_address TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_share_percent DECIMAL(5,2) DEFAULT 30.00;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_share_percent DECIMAL(5,2) DEFAULT 70.00;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_share_amount DECIMAL(10,2);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_share_amount DECIMAL(10,2);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS company_snapshot JSONB;

-- 2. Create index on company snapshot / company lookup for reporting
CREATE INDEX IF NOT EXISTS idx_trips_driver_share ON trips(driver_share_amount);

-- 3. Backfill snapshot and revenue shares for any existing trips
UPDATE trips t
   SET company_name = c.name,
       company_phone = c.phone,
       company_email = c.email,
       company_address = c.address,
       driver_share_percent = COALESCE(c.driver_share_percent, 30.00),
       company_share_percent = COALESCE(c.company_share_percent, 70.00),
       driver_share_amount = ROUND(t.trip_amount * (COALESCE(c.driver_share_percent, 30.00) / 100.0), 2),
       company_share_amount = ROUND(t.trip_amount - ROUND(t.trip_amount * (COALESCE(c.driver_share_percent, 30.00) / 100.0), 2), 2),
       company_snapshot = jsonb_build_object(
         'company_id', c.id,
         'name', c.name,
         'contact_name', c.contact_name,
         'email', c.email,
         'phone', c.phone,
         'address', c.address,
         'driver_share_percent', COALESCE(c.driver_share_percent, 30.00),
         'company_share_percent', COALESCE(c.company_share_percent, 70.00),
         'total_trip_amount', t.trip_amount,
         'driver_share_amount', ROUND(t.trip_amount * (COALESCE(c.driver_share_percent, 30.00) / 100.0), 2),
         'company_share_amount', ROUND(t.trip_amount - ROUND(t.trip_amount * (COALESCE(c.driver_share_percent, 30.00) / 100.0), 2), 2),
         'snapshot_at', t.created_at
       )
  FROM orders o
  JOIN companies c ON o.company_id = c.id
 WHERE t.order_id = o.id
   AND t.company_snapshot IS NULL;
