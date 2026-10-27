-- ============================================================================
-- Migration: 031_wallet_manual_adjustments_audit.sql
-- Description: Extends wallet_transactions with administrative audit tracking
--              columns for manual balance credits, reimbursements, and provenance.
-- ============================================================================

DO $$
BEGIN
  -- 1. Extend wallet_transactions table with audit metadata columns
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'wallet_transactions') THEN
    ALTER TABLE wallet_transactions
      ADD COLUMN IF NOT EXISTS created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS adjustment_category VARCHAR(100),
      ADD COLUMN IF NOT EXISTS audit_notes TEXT,
      ADD COLUMN IF NOT EXISTS is_manual_adjustment BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS previous_balance DECIMAL(12,2),
      ADD COLUMN IF NOT EXISTS ip_address VARCHAR(100),
      ADD COLUMN IF NOT EXISTS user_agent TEXT;
  END IF;
END $$;

-- 2. Performance indexes for audit querying and admin attribution
CREATE INDEX IF NOT EXISTS idx_wallet_tx_manual ON wallet_transactions(is_manual_adjustment);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_created_by ON wallet_transactions(created_by);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_category ON wallet_transactions(adjustment_category);
