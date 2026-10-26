-- 022_invoices_statement_link.sql
-- Feature #50: Automatically generate company invoice after statement verification
-- Adds statement_id foreign key, unique index to prevent duplicate invoices, and default billing system settings.

-- 1. Add statement_id column to invoices table
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS statement_id BIGINT REFERENCES monthly_statements(id) ON DELETE SET NULL;

-- 2. Create unique index to guarantee one invoice per statement (duplicate prevention)
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_statement_id_unique ON invoices(statement_id) WHERE statement_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_invoices_statement ON invoices(statement_id);

-- 3. Seed default billing due days configuration in system_settings if not present
INSERT INTO system_settings (key, value, description)
VALUES ('billing_invoice_due_days', '14', 'Standard payment terms in days from statement verification to invoice due date (e.g. Net 14).')
ON CONFLICT (key) DO NOTHING;
