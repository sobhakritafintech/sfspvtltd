-- Google customer sign-in and email-only notification policy. Back up the database first.
SET NAMES utf8mb4;

-- Google subject is the stable provider identifier; nullable for customers who have not linked Google.
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE customers ADD COLUMN google_sub VARCHAR(255) NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customers' AND column_name='google_sub');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;

SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE customers ADD UNIQUE KEY uq_customers_google_sub (google_sub)','SELECT 1') FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='customers' AND index_name='uq_customers_google_sub');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;

-- Keep legacy enum columns/tables to preserve historical records; all new app code uses email only.
UPDATE notification_preferences SET sms_enabled=0, whatsapp_enabled=0;
UPDATE notification_outbox SET status='failed', last_error='SMS/WhatsApp delivery retired; email only is supported', updated_at=NOW() WHERE channel IN ('sms','whatsapp') AND status IN ('queued','processing');
