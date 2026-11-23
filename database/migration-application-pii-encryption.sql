-- Run once on an existing database after taking a verified backup.
-- The application API requires APPLICATION_PII_ENCRYPTION_KEY (64 hex characters)
-- in the server environment before accepting full loan applications.
ALTER TABLE applications
  ADD COLUMN encrypted_payload MEDIUMTEXT NULL
  COMMENT 'AES-256-GCM encrypted applicant KYC and address details'
  AFTER payload_json;
