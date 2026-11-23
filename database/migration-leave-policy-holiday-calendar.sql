-- Sobhakrita leave policy and annual holiday calendar configuration.
-- Run once in MySQL Workbench against the existing `sobhakrita` database.
-- This creates configuration tables only; it does not alter employee or leave-request records.
USE sobhakrita;

CREATE TABLE IF NOT EXISTS leave_policies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  leave_type VARCHAR(80) NOT NULL,
  annual_days DECIMAL(7,2) NULL,
  prorate_by_joining_date TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_leave_policies_type (leave_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO leave_policies (leave_type, annual_days, prorate_by_joining_date, is_active, sort_order)
VALUES
  ('Casual Leave', 12, 1, 1, 0),
  ('Sick Leave', 12, 1, 1, 1),
  ('Earned Leave', 15, 1, 1, 2),
  ('Unpaid Leave', NULL, 0, 1, 3)
ON DUPLICATE KEY UPDATE leave_type = VALUES(leave_type);

CREATE TABLE IF NOT EXISTS holidays (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  holiday_date DATE NOT NULL,
  holiday_name VARCHAR(160) NOT NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_holidays_date (holiday_date),
  KEY idx_holidays_date (holiday_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep the existing portal's standard holiday defaults for 2026.
INSERT INTO holidays (holiday_date, holiday_name)
VALUES
  ('2026-01-26', 'Republic Day'),
  ('2026-05-01', 'May Day'),
  ('2026-08-15', 'Independence Day'),
  ('2026-10-02', 'Gandhi Jayanti'),
  ('2026-12-25', 'Christmas')
ON DUPLICATE KEY UPDATE holiday_name = VALUES(holiday_name);
