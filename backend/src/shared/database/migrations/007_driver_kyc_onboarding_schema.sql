-- 007_driver_kyc_onboarding_schema.sql
-- Adds full KYC onboarding and verification support for Drivers

-- 1. Extend drivers table with KYC state, selfie, and nominee details
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS kyc_current_step INTEGER NOT NULL DEFAULT 1;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS rejected_fields TEXT[] DEFAULT '{}';
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS selfie_url VARCHAR(500);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS gender VARCHAR(20);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS address TEXT;

-- Nominee fields
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_name VARCHAR(255);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_relation VARCHAR(100);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_dob DATE;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_id_type VARCHAR(50);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_id_url VARCHAR(500);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_id_number VARCHAR(100);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS nominee_phone VARCHAR(50);

-- Review audit timestamps
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS reviewed_by BIGINT REFERENCES users(id) ON DELETE SET NULL;

-- 2. Extend driver_documents table with back image, document number, issue date and rejection note
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS back_document_url VARCHAR(500);
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS document_number VARCHAR(100);
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS issue_date DATE;
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS rejection_note TEXT;

-- Index for querying driver KYC state and document statuses
CREATE INDEX IF NOT EXISTS idx_drivers_status ON drivers(status);
CREATE INDEX IF NOT EXISTS idx_driver_documents_verification ON driver_documents(driver_id, verification_status);
