-- Monthly business targets for employees, branches and regions. Run once after organization/branch migrations.
-- Business achievement is derived from disbursed application loanAmount for the selected month.
CREATE TABLE IF NOT EXISTS performance_targets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  scope_type ENUM('employee','branch','region') NOT NULL,
  scope_id BIGINT UNSIGNED NOT NULL,
  period_start DATE NOT NULL,
  target_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  set_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_performance_target_scope_period (scope_type,scope_id,period_start),
  KEY idx_performance_target_period (period_start,scope_type),
  CONSTRAINT fk_performance_target_set_by FOREIGN KEY (set_by) REFERENCES employees(id) ON DELETE SET NULL,
  CONSTRAINT chk_performance_target_nonnegative CHECK (target_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
