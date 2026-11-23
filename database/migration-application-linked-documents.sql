-- Link customer-uploaded additional files directly to an application.
-- Run once against an existing production database after taking a backup.
-- Existing document-request uploads remain linked through request_id.
ALTER TABLE documents
  ADD COLUMN application_id BIGINT UNSIGNED NULL AFTER request_id,
  ADD KEY idx_documents_application (application_id, created_at),
  ADD CONSTRAINT fk_document_application
    FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE;
