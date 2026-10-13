-- Migration 006: Add unique constraint on (company_id, document_type) for company compliance documents
-- Enforces that a company can only have one active compliance document per document type.

DROP INDEX IF EXISTS idx_company_documents_company_type;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_company_doc_type 
ON company_documents(company_id, document_type);
