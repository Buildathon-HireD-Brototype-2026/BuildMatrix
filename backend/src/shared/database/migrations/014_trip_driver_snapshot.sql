-- 014_trip_driver_snapshot.sql
-- Stores an immutable historical snapshot of driver credentials at the time of trip creation or assignment.
-- Preserves driver name, phone, license number, license expiry date, address, and structured snapshot metadata.

-- 1. Add snapshot columns to trips table
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_name VARCHAR(255);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_phone VARCHAR(50);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_license_number VARCHAR(100);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_license_expiry DATE;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_address TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_snapshot JSONB;

-- 2. Create index on trips order_id and driver_id for fast joins
CREATE INDEX IF NOT EXISTS idx_trips_order_id ON trips(order_id);
CREATE INDEX IF NOT EXISTS idx_trips_driver_id ON trips(driver_id);

-- 3. Backfill snapshot for any existing trips with assigned driver
UPDATE trips t
   SET driver_name = u.name,
       driver_phone = u.phone,
       driver_license_number = d.license_number,
       driver_license_expiry = d.license_expiry,
       driver_address = CASE
         WHEN d.address IS NOT NULL AND d.address ~ '^\s*\{.*\}\s*$' THEN
           COALESCE(
             NULLIF((d.address::jsonb->>'formatted'), ''),
             NULLIF((d.address::jsonb->>'city') || ', ' || (d.address::jsonb->>'state'), ', '),
             d.address
           )
         ELSE d.address
       END,
       driver_snapshot = jsonb_build_object(
         'driver_id', d.id,
         'name', u.name,
         'phone', u.phone,
         'email', u.email,
         'license_number', d.license_number,
         'license_expiry', d.license_expiry,
         'license_types', d.license_types,
         'address', d.address,
         'assigned_at', t.created_at
       )
  FROM drivers d
  JOIN users u ON d.user_id = u.id
 WHERE t.driver_id = d.id
   AND t.driver_name IS NULL;
