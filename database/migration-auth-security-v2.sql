-- Sobhakrita OTP delivery tracking and persistent login lockouts.
-- Back up the database before applying. Compatible with MySQL 8.x / MariaDB.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS notification_delivery_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  outbox_id BIGINT UNSIGNED NOT NULL,
  event_type VARCHAR(40) NOT NULL,
  provider_message_id VARCHAR(190) NULL,
  payload JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_delivery_outbox (outbox_id,created_at),
  CONSTRAINT fk_delivery_outbox FOREIGN KEY (outbox_id) REFERENCES notification_outbox(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_delivery_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  user_type ENUM('customer','employee') NOT NULL,
  channel ENUM('email','whatsapp') NOT NULL,
  challenge_hash CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_recovery_delivery_user_channel_time (user_type,user_id,channel,created_at),
  KEY idx_recovery_delivery_challenge (challenge_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_security_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_type ENUM('customer','employee') NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_login_security_user (user_type,user_id),
  KEY idx_login_security_lock (locked_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SMS is disabled by policy; preserve the column for backward compatibility but default it off.
ALTER TABLE notification_preferences MODIFY sms_enabled TINYINT(1) NOT NULL DEFAULT 0;
UPDATE notification_preferences SET sms_enabled=0;

-- Add verification timestamps only when missing (MySQL-compatible conditional DDL).
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE customers ADD COLUMN phone_verified_at DATETIME NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customers' AND column_name='phone_verified_at');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE employees ADD COLUMN email_verified_at DATETIME NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='employees' AND column_name='email_verified_at');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE employees ADD COLUMN phone_verified_at DATETIME NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='employees' AND column_name='phone_verified_at');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;
