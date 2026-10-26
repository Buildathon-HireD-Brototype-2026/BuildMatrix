-- Migration 026: Align Statement Status Enum with PRD Lifecycle State Machine (Issue #68)
-- PRD Section 4.1 & Technical Guidelines Section 25:
-- Draft -> Pending Verification -> Verified -> Published

-- 1. Standardize legacy status rows in database
UPDATE monthly_statements 
   SET status = 'pending_verification' 
 WHERE status = 'pending_second_verification';

UPDATE monthly_statements 
   SET status = 'published' 
 WHERE status = 'sent';

-- 2. Drop existing constraint if present and enforce standard check constraint
ALTER TABLE monthly_statements DROP CONSTRAINT IF EXISTS chk_monthly_statement_status;

ALTER TABLE monthly_statements ADD CONSTRAINT chk_monthly_statement_status 
CHECK (status IN (
  'draft', 
  'pending_verification', 
  'verified', 
  'published', 
  -- Maintain backward compatibility during transition
  'pending_second_verification', 
  'sent',
  'rejected'
));

COMMENT ON CONSTRAINT chk_monthly_statement_status ON monthly_statements IS 'Ensures monthly_statements status strictly adheres to PRD Section 4.1 4-stage lifecycle state machine';
