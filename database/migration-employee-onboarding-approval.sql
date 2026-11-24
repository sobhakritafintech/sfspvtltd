-- Employee onboarding approval workflow.
-- Apply after migration-organization-roles-and-branches.sql and the employee-code migration.
-- Existing employee and customer records are preserved.
CREATE TABLE IF NOT EXISTS employee_onboarding_approvals (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  status ENUM('Pending MD Approval','Approved','Rejected') NOT NULL DEFAULT 'Pending MD Approval',
  reason VARCHAR(1000) NULL,
  proposed_annual_ctc DECIMAL(14,2) NULL,
  proposed_monthly_ctc DECIMAL(14,2) NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  review_note VARCHAR(2000) NULL,
  appointment_letter_sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_employee_onboarding_employee (employee_id),
  KEY idx_employee_onboarding_status_created (status, created_at),
  KEY idx_employee_onboarding_creator (created_by, created_at),
  CONSTRAINT fk_employee_onboarding_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_employee_onboarding_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_employee_onboarding_reviewer FOREIGN KEY (reviewed_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
