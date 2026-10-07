-- ============================================================================
-- Migration 004: Review Feedback Schema Enhancements & Trip Lifecycle Support
-- Covers Items:
--   Item 2: ETA / Estimated Duration & Distance Tracking (orders & trips)
--   Item 3: Rejection Reason Audit Fields (rejected_by, rejected_at in orders)
--   Item 4: Trip Start and Closure Selfie Records (start_selfie_url, closure_selfie_url in trips)
--   Item 5: Driver Availability Calendar Table (driver_availability)
--   Item 6: Trip Report Generation Tracking (report_generation_logs)
--   Item 8: Contact Details for Partner Orders (contact_person, contact_phone, receiver_phone in orders)
--   Item 9: Unassigned Trip Status & Dynamic Driver Assignment Support (trips)
-- ============================================================================

-- 1. ORDERS TABLE ENHANCEMENTS (Items 2, 3, 8)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_person VARCHAR(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS receiver_phone VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS estimated_duration_minutes INTEGER;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS estimated_distance_km DECIMAL(6,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS rejected_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_orders_rejected_by ON orders(rejected_by);
CREATE INDEX IF NOT EXISTS idx_orders_contact_phone ON orders(contact_phone);

-- 2. TRIPS TABLE ENHANCEMENTS (Items 2, 4, 9 & Unassigned Flow)
-- Make driver_id nullable to support initial unassigned trips
ALTER TABLE trips ALTER COLUMN driver_id DROP NOT NULL;
ALTER TABLE trips ALTER COLUMN status SET DEFAULT 'unassigned';

-- Add selfie verification URLs
ALTER TABLE trips ADD COLUMN IF NOT EXISTS start_selfie_url VARCHAR(500);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS closure_selfie_url VARCHAR(500);

-- Add ETA and telemetry estimations
ALTER TABLE trips ADD COLUMN IF NOT EXISTS eta TIMESTAMP;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS estimated_duration_minutes INTEGER;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS estimated_distance_km DECIMAL(6,2);

CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status);
CREATE INDEX IF NOT EXISTS idx_trips_driver_status ON trips(driver_id, status);

-- 3. DRIVER AVAILABILITY CALENDAR TABLE (Item 5)
CREATE TABLE IF NOT EXISTS driver_availability (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  driver_id BIGINT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'available',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_driver_avail_times CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_driver_availability_driver_date ON driver_availability(driver_id, date);
CREATE INDEX IF NOT EXISTS idx_driver_availability_status ON driver_availability(status);

-- 4. REPORT GENERATION AUDIT TRACKING TABLE (Item 6)
CREATE TABLE IF NOT EXISTS report_generation_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  report_type VARCHAR(100) NOT NULL,
  format VARCHAR(20) NOT NULL DEFAULT 'pdf',
  parameters JSONB,
  file_url VARCHAR(500),
  status VARCHAR(50) NOT NULL DEFAULT 'completed',
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_report_generation_logs_user ON report_generation_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_report_generation_logs_type ON report_generation_logs(report_type);
CREATE INDEX IF NOT EXISTS idx_report_generation_logs_date ON report_generation_logs(generated_at);
