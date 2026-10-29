-- 028_invoice_payment_submission.sql
-- Feature #76: Add Payment Completion Submission and Proof Receipt Upload on Invoices

-- 1. Update check constraint on invoices.payment_status to allow 'payment_submitted' and 'pending'
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_payment_status_check;
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS chk_invoices_payment_status;

ALTER TABLE invoices ADD CONSTRAINT chk_invoices_payment_status 
  CHECK (payment_status IN ('unpaid', 'pending', 'payment_submitted', 'in_progress', 'partial', 'paid', 'overdue'));

-- 2. Add payment metadata columns to invoices table
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(100);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS bank_name VARCHAR(150);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_date DATE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS paid_amount DECIMAL(12,2) DEFAULT 0.00;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_receipt_url TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_receipt_name VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_receipt_path VARCHAR(500);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_notes TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_submitted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_verified_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMP WITH TIME ZONE;

-- 3. Add performance index for payment status and submission lookup
CREATE INDEX IF NOT EXISTS idx_invoices_payment_ref ON invoices(payment_reference);
CREATE INDEX IF NOT EXISTS idx_invoices_payment_submitted_at ON invoices(payment_submitted_at);
