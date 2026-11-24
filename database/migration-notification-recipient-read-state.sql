-- Run once on an existing Sobhakrita database after taking a backup.
-- The legacy notifications table used the former users table and lacked recipient type/read state.
-- The current portal authenticates customers and employees from separate tables, so notifications
-- must use a polymorphic (user_type, user_id) recipient without a foreign key to the legacy users table.

DELIMITER $$
DROP PROCEDURE IF EXISTS migrate_notification_recipient_read_state$$
CREATE PROCEDURE migrate_notification_recipient_read_state()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema=DATABASE() AND table_name='notifications' AND column_name='user_type'
  ) THEN
    ALTER TABLE notifications ADD COLUMN user_type ENUM('customer','employee','admin','system') NOT NULL DEFAULT 'customer' AFTER user_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema=DATABASE() AND table_name='notifications' AND column_name='is_read'
  ) THEN
    ALTER TABLE notifications ADD COLUMN is_read TINYINT(1) NOT NULL DEFAULT 0 AFTER detail;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema=DATABASE() AND table_name='notifications'
      AND constraint_name='fk_notif_user' AND constraint_type='FOREIGN KEY'
  ) THEN
    ALTER TABLE notifications DROP FOREIGN KEY fk_notif_user;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema=DATABASE() AND table_name='notifications' AND index_name='idx_notif_recipient'
  ) THEN
    ALTER TABLE notifications ADD KEY idx_notif_recipient (user_type,user_id,created_at);
  END IF;
END$$
CALL migrate_notification_recipient_read_state()$$
DROP PROCEDURE migrate_notification_recipient_read_state$$
DELIMITER ;
