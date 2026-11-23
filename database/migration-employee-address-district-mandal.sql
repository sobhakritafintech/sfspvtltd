-- Sobhakrita: add address directory fields to employee profiles.
-- Safe to run more than once. This migration preserves all employee records.
USE sobhakrita;

DROP PROCEDURE IF EXISTS ensure_employee_address_directory_columns;
DELIMITER $$
CREATE PROCEDURE ensure_employee_address_directory_columns()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'employees' AND column_name = 'district'
  ) THEN
    ALTER TABLE employees ADD COLUMN district VARCHAR(100) NULL AFTER city;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'employees' AND column_name = 'mandal'
  ) THEN
    ALTER TABLE employees ADD COLUMN mandal VARCHAR(100) NULL AFTER district;
  END IF;
END$$
DELIMITER ;

CALL ensure_employee_address_directory_columns();
DROP PROCEDURE ensure_employee_address_directory_columns;
