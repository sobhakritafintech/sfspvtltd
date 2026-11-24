-- Sobhakrita organization roles and branch hierarchy migration. Back up first; run once.
-- Does not drop or rewrite employee, customer, application, password-hash, or private-storage data.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS organization_regions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  -- FK to employees.id; keep the same numeric type as employees.id (not employee_code).
  regional_manager_id BIGINT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_org_region_name (name),
  CONSTRAINT fk_org_region_manager FOREIGN KEY (regional_manager_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS organization_branches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  region_id BIGINT UNSIGNED NULL,
  name VARCHAR(120) NOT NULL,
  branch_code VARCHAR(40) NULL,
  branch_manager_id BIGINT UNSIGNED NULL,
  address VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_org_branch_name (name), UNIQUE KEY uq_org_branch_code (branch_code),
  KEY idx_org_branch_region (region_id,is_active),
  CONSTRAINT fk_org_branch_region FOREIGN KEY (region_id) REFERENCES organization_regions(id) ON DELETE SET NULL,
  CONSTRAINT fk_org_branch_manager FOREIGN KEY (branch_manager_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
ALTER TABLE employees
  ADD COLUMN designation VARCHAR(60) NOT NULL DEFAULT 'Employee',
  ADD COLUMN region_id BIGINT UNSIGNED NULL,
  ADD COLUMN branch_id BIGINT UNSIGNED NULL,
  ADD COLUMN employment_status ENUM('Pending','Active','On Leave','Notice Period','Exited') NOT NULL DEFAULT 'Active',
  ADD COLUMN role_effective_from DATE NULL,
  ADD KEY idx_employee_designation_active (designation,is_active),
  ADD KEY idx_employee_region_branch (region_id,branch_id,is_active),
  ADD CONSTRAINT fk_employee_org_region FOREIGN KEY (region_id) REFERENCES organization_regions(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_employee_org_branch FOREIGN KEY (branch_id) REFERENCES organization_branches(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS organization_audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_employee_id BIGINT UNSIGNED NULL,
  target_employee_id BIGINT UNSIGNED NULL,
  action VARCHAR(80) NOT NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  reason VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_org_audit_target (target_employee_id,created_at),
  KEY idx_org_audit_actor (actor_employee_id,created_at),
  CONSTRAINT fk_org_audit_actor FOREIGN KEY (actor_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
  CONSTRAINT fk_org_audit_target FOREIGN KEY (target_employee_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Normalize legacy job titles into the new business designation without changing account access roles.
UPDATE employees SET designation=CASE
  WHEN LOWER(job_title) LIKE '%managing director%' OR LOWER(job_title)='director' THEN 'Managing Director'
  WHEN LOWER(job_title) LIKE '%regional manager%' THEN 'Regional Manager'
  WHEN LOWER(job_title) LIKE '%branch manager%' THEN 'Branch Manager'
  WHEN LOWER(job_title)='hr' OR LOWER(job_title) LIKE '%human resource%' THEN 'HR'
  WHEN LOWER(job_title) LIKE '%finance%' OR LOWER(job_title) LIKE '%payroll%' THEN 'Finance/Payroll'
  WHEN LOWER(job_title) LIKE '%compliance%' OR LOWER(job_title) LIKE '%security%' THEN 'Security/Compliance'
  WHEN LOWER(job_title) LIKE '%operation%' THEN 'Central Operations'
  WHEN LOWER(job_title) LIKE '%it administrator%' OR LOWER(job_title) LIKE '%access administrator%' THEN 'IT/Access Administrator'
  ELSE COALESCE(NULLIF(job_title,''),'Employee') END
WHERE designation='Employee';
