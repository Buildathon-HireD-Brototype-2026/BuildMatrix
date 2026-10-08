-- ADM-011 / ADM-012: Company Documents Schema & Metadata Migration
-- Creates company_documents table for enterprise client compliance documents

CREATE TABLE IF NOT EXISTS company_documents (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL,
  document_url VARCHAR(500) NOT NULL,
  original_filename VARCHAR(255),
  stored_filename VARCHAR(255),
  mime_type VARCHAR(100),
  file_size INTEGER,
  expiry_date DATE,
  verification_status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Performance indexes for lookup and filtering
CREATE INDEX IF NOT EXISTS idx_company_documents_company_id ON company_documents(company_id);
CREATE INDEX IF NOT EXISTS idx_company_documents_company_type ON company_documents(company_id, document_type);
CREATE INDEX IF NOT EXISTS idx_company_documents_status ON company_documents(verification_status);
