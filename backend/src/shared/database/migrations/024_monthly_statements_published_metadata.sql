-- Migration 024: Add published metadata to monthly_statements (Issue #69)
-- Records publication timestamp and administrator who explicitly released the statement to the corporate partner portal.

ALTER TABLE monthly_statements ADD COLUMN IF NOT EXISTS published_at TIMESTAMP;
ALTER TABLE monthly_statements ADD COLUMN IF NOT EXISTS published_by BIGINT REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_monthly_statements_published_at ON monthly_statements(published_at);
CREATE INDEX IF NOT EXISTS idx_monthly_statements_published_by ON monthly_statements(published_by);

COMMENT ON COLUMN monthly_statements.published_at IS 'Timestamp when finance admin published the statement to partner portal';
COMMENT ON COLUMN monthly_statements.published_by IS 'Administrator user ID who executed the publish action';
