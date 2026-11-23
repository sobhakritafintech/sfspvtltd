-- Run once on an existing Sobhakrita Node/MySQL database after taking a backup.
-- Populate lenders only with approved Sobhakrita lender partners.
CREATE TABLE IF NOT EXISTS lenders (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(160) NOT NULL,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_lender_name (name),
 KEY idx_lender_active (is_active,name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE applications
 ADD COLUMN lender_id BIGINT UNSIGNED NULL AFTER assigned_employee_id,
 ADD KEY idx_app_lender (lender_id),
 ADD CONSTRAINT fk_app_lender FOREIGN KEY (lender_id) REFERENCES lenders(id) ON DELETE SET NULL;

-- Add approved lender records separately, using the actual partner roster.
