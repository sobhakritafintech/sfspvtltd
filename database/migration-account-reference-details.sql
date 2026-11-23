-- Account reference details for KYC and employee payout bank information.
-- Values are encrypted by the application before they are written to this table.
-- This migration does NOT integrate with UIDAI, banks, NPCI, or any OTP service.
CREATE TABLE IF NOT EXISTS account_reference_details (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  account_type ENUM('customer','employee') NOT NULL,
  account_id BIGINT UNSIGNED NOT NULL,
  encrypted_details LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_account_reference_owner (account_type, account_id),
  KEY idx_account_reference_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
