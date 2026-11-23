-- Run once on an existing database after the employee team/leave migration.
-- This records payroll/payout metadata only; do not store bank account numbers here.
CREATE TABLE IF NOT EXISTS employee_payouts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  period_label VARCHAR(80) NOT NULL,
  period_start DATE NOT NULL,
  payment_date DATE NULL,
  gross_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
  net_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('Pending','Paid','On Hold') NOT NULL DEFAULT 'Pending',
  reference VARCHAR(100) NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_employee_payout_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_employee_payout_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT,
  UNIQUE KEY uq_employee_payout_period (employee_id,period_start),
  KEY idx_employee_payout_status (status,payment_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
