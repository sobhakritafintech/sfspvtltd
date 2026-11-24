-- Allow customer accounts created with Google to omit a mobile number and local password.
-- Google identity (google_sub) and verified email remain the authentication credentials.
-- Safe to rerun on MySQL 8.0.26+ / compatible MariaDB.
ALTER TABLE customers
  MODIFY COLUMN phone VARCHAR(20) NULL,
  MODIFY COLUMN password_hash VARCHAR(255) NULL;
