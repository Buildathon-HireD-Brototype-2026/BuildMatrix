-- BEA-002: Add file upload metadata columns to driver_documents
-- Adds original_filename, stored_filename, mime_type, file_size for secure document uploads

ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS original_filename VARCHAR(255);
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS stored_filename VARCHAR(255);
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS mime_type VARCHAR(100);
ALTER TABLE driver_documents ADD COLUMN IF NOT EXISTS file_size INTEGER;

-- Index for faster lookup by driver_id and document_type
CREATE INDEX IF NOT EXISTS idx_driver_documents_driver_type ON driver_documents(driver_id, document_type);
