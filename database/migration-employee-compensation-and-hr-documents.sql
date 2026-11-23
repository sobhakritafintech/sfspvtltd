-- Employee compensation history and secure HR document library.
-- Apply once to an existing database. Keep previous payroll/offboarding migrations applied.
CREATE TABLE IF NOT EXISTS employee_compensation_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  annual_ctc DECIMAL(14,2) NOT NULL,
  monthly_ctc DECIMAL(14,2) NOT NULL,
  effective_from DATE NOT NULL,
  change_reason VARCHAR(200) NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_employee_comp_history_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_employee_comp_history_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT,
  KEY idx_employee_compensation_latest (employee_id,effective_from,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employee_hr_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  category VARCHAR(80) NOT NULL,
  title VARCHAR(160) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL,
  uploaded_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_employee_hr_doc_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_employee_hr_doc_uploader FOREIGN KEY (uploaded_by) REFERENCES employees(id) ON DELETE RESTRICT,
  KEY idx_employee_hr_doc_owner (employee_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
