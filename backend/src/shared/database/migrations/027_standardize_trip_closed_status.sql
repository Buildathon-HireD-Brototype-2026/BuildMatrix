-- Migration 027: Standardize Trip Terminal State from Completed to Closed per PRD State Machine (Issue #67)
-- PRD Section 4.1 & Technical Guidelines Section 25:
-- Unassigned -> Assigned -> Ongoing -> Closed

-- 1. Standardize historical completed trips to closed in trips table
UPDATE trips SET status = 'closed' WHERE status = 'completed';

-- 2. Drop existing constraint if present and enforce check constraint
ALTER TABLE trips DROP CONSTRAINT IF EXISTS chk_trip_status;

ALTER TABLE trips ADD CONSTRAINT chk_trip_status 
CHECK (status IN (
  'unassigned',
  'assigned',
  'ongoing',
  'closed',
  'cancelled',
  'completed'
));

COMMENT ON CONSTRAINT chk_trip_status ON trips IS 'Ensures trips status adheres to PRD Section 4.1 lifecycle state machine: unassigned -> assigned -> ongoing -> closed';
