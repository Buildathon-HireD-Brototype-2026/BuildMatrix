-- 011_driver_nominee_phone.sql
-- Add nominee_phone to drivers table for nominee & emergency contact number
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_phone VARCHAR(50);
