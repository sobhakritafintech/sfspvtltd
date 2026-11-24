-- Sobhakrita authentication recovery and notification infrastructure.
-- Run once on the existing production database after taking a backup.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS password_reset_otps (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 challenge_hash CHAR(64) NOT NULL,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 otp_hash CHAR(64) NOT NULL,
 delivery_method ENUM('email','mobile','both') NOT NULL,
 mobile_channel ENUM('sms','whatsapp') NULL,
 expires_at DATETIME NOT NULL,
 attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
 max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,
 resend_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
 last_sent_at DATETIME NOT NULL,
 verified_at DATETIME NULL,
 reset_token_hash CHAR(64) NULL,
 reset_expires_at DATETIME NULL,
 consumed_at DATETIME NULL,
 request_ip_hash CHAR(64) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_password_reset_challenge (challenge_hash),
 KEY idx_password_reset_user_created (user_type,user_id,created_at),
 KEY idx_password_reset_expiry (expires_at),
 KEY idx_password_reset_token (reset_token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 email_enabled TINYINT(1) NOT NULL DEFAULT 1,
 sms_enabled TINYINT(1) NOT NULL DEFAULT 0,
 whatsapp_enabled TINYINT(1) NOT NULL DEFAULT 0,
 in_app_enabled TINYINT(1) NOT NULL DEFAULT 1,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_notification_preferences_user (user_type,user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_outbox (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 event_key VARCHAR(120) NOT NULL,
 channel ENUM('email','sms','whatsapp') NOT NULL,
 recipient VARCHAR(190) NOT NULL,
 subject VARCHAR(255) NULL,
 message TEXT NOT NULL,
 application_id BIGINT UNSIGNED NULL,
 query_id BIGINT UNSIGNED NULL,
 status ENUM('queued','processing','sent','failed') NOT NULL DEFAULT 'queued',
 attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
 next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sent_at DATETIME NULL,
 last_error VARCHAR(1000) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_outbox_queue (status,next_attempt_at,id),
 KEY idx_outbox_user (user_type,user_id,created_at),
 KEY idx_outbox_event (event_key,created_at),
 KEY idx_outbox_app (application_id),
 KEY idx_outbox_query (query_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verification timestamp columns are added conditionally by migration-auth-security-v2.sql
-- to remain compatible with MySQL 8.x and MariaDB.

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
