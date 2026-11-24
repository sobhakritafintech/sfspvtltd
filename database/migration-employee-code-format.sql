-- Sobhakrita employee code format: SFS + 3-digit branch number + 3-digit employee number.
-- Example: SFS001001 = branch 001, employee 001.
-- Run AFTER migration-organization-roles-and-branches.sql. Back up first.
-- Chittoor is assigned branch number 001; existing branches are renumbered deterministically with Chittoor first.

-- regional_manager_id intentionally remains BIGINT UNSIGNED because it is a foreign key to employees.id.
-- Do not change it to VARCHAR just because employee_code is human-readable; store the employee ID as the relationship key.
ALTER TABLE organization_branches ADD COLUMN branch_number INT UNSIGNED NULL;

-- Canonical region and branch requested for the initial organization setup.
INSERT INTO organization_regions (name, is_active)
SELECT 'Chittoot', 1
WHERE NOT EXISTS (SELECT 1 FROM organization_regions WHERE LOWER(name) = 'chittoot');

INSERT INTO organization_branches (name, branch_code, region_id, address, is_active)
SELECT 'Chittoor', 'SFS-001', r.id, 'Chittoor', 1
FROM organization_regions r
WHERE LOWER(r.name) = 'chittoot'
  AND NOT EXISTS (SELECT 1 FROM organization_branches WHERE LOWER(name) = 'chittoor');

-- Ensure an existing Chittoor branch uses the requested region and canonical branch code.
UPDATE organization_branches b
JOIN organization_regions r ON LOWER(r.name) = 'chittoot'
SET b.branch_code = COALESCE(NULLIF(b.branch_code, ''), 'SFS-001'),
    b.region_id = r.id
WHERE LOWER(b.name) = 'chittoor';

-- Chittoor is always branch 001; other branches receive stable numbers by name/id.
SET @branch_number := 1;
UPDATE organization_branches
SET branch_number = CASE WHEN LOWER(name) = 'chittoor' THEN 1 ELSE (@branch_number := @branch_number + 1) END
ORDER BY CASE WHEN LOWER(name) = 'chittoor' THEN 0 ELSE 1 END, name, id;
ALTER TABLE organization_branches
  MODIFY branch_number INT UNSIGNED NOT NULL,
  ADD UNIQUE KEY uq_organization_branch_number (branch_number);

-- Employee codes are identifiers and must never be duplicated. MySQL permits multiple NULLs for legacy rows.
ALTER TABLE employees ADD UNIQUE KEY uq_employees_employee_code (employee_code);

CREATE TABLE IF NOT EXISTS employee_code_sequences (
  branch_number INT UNSIGNED NOT NULL PRIMARY KEY,
  last_employee_number INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_employee_code_sequence_range CHECK (branch_number <= 999 AND last_employee_number <= 999)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Initialize each branch sequence from valid existing SFS codes, if any.
INSERT INTO employee_code_sequences (branch_number, last_employee_number)
SELECT b.branch_number,
       COALESCE(MAX(CASE WHEN e.employee_code REGEXP CONCAT('^SFS', LPAD(b.branch_number, 3, '0'), '[0-9]{3}$')
                         THEN CAST(RIGHT(e.employee_code, 3) AS UNSIGNED) ELSE 0 END), 0)
FROM organization_branches b
LEFT JOIN employees e ON e.employee_code LIKE CONCAT('SFS', LPAD(b.branch_number, 3, '0'), '%')
GROUP BY b.branch_number
ON DUPLICATE KEY UPDATE last_employee_number = GREATEST(last_employee_number, VALUES(last_employee_number));

-- Reserve branch 000 for company-wide / non-branch employees (e.g. leadership and central HR).
INSERT INTO employee_code_sequences (branch_number, last_employee_number)
SELECT 0, COALESCE(MAX(CAST(RIGHT(employee_code, 3) AS UNSIGNED)), 0)
FROM employees WHERE employee_code REGEXP '^SFS000[0-9]{3}$'
ON DUPLICATE KEY UPDATE last_employee_number = GREATEST(last_employee_number, VALUES(last_employee_number));

SELECT id, name, branch_number, branch_code, is_active
FROM organization_branches ORDER BY branch_number;
