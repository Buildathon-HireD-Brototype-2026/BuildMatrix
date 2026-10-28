-- Migration 033: Add reimbursement tracking columns to trip_expenses table
ALTER TABLE trip_expenses
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS reimbursed_at TIMESTAMP WITH TIME ZONE NULL,
  ADD COLUMN IF NOT EXISTS reimbursed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS wallet_transaction_id BIGINT REFERENCES wallet_transactions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_trip_expenses_status ON trip_expenses(status);
CREATE INDEX IF NOT EXISTS idx_trip_expenses_trip_id ON trip_expenses(trip_id);
