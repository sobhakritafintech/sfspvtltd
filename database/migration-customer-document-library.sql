-- Sobhakrita customer document library migration
-- Run once against an existing database. Back up the database before applying.
ALTER TABLE documents
  MODIFY COLUMN request_id BIGINT UNSIGNED NULL,
  ADD COLUMN customer_id BIGINT UNSIGNED NULL AFTER request_id,
  ADD COLUMN category VARCHAR(80) NULL AFTER customer_id,
  ADD KEY idx_documents_customer (customer_id, created_at),
  ADD CONSTRAINT fk_document_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
