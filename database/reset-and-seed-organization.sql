-- Sobhakrita organization RESET + fresh sample setup (DESTRUCTIVE to the sample organization setup).
-- This script resets ONLY the four named sample staff accounts and the Chittoor/Chittoot organization setup.
-- It does NOT delete customers, applications, loans, documents, payment records, or unrelated employees.
-- Existing employee IDs are preserved to avoid breaking references from business records.
-- Temporary password for all four sample accounts: TempSFS2026!ChangeMe
-- Every account is flagged must_change_password=1. Change the password at first login.
-- Prerequisites: run migration-organization-roles-and-branches.sql and migration-employee-code-format.sql first.

SET NAMES utf8mb4;
START TRANSACTION;

-- Remove the sample employee codes first so the desired codes can be assigned without collisions among these accounts.
UPDATE employees
SET employee_code = NULL
WHERE email IN (
  'shalini.peddineni@gmail.com',
  'somasekhar.anigunti@gmail.com',
  'peddineni.karthik@gmail.com',
  'peddineni.bhuvana@gmail.com'
);

-- Upsert sample accounts. This refreshes their temporary passwords and standard role/profile fields.
-- Existing IDs remain unchanged when the email already exists.
INSERT INTO employees
(full_name,email,phone,password_hash,role,is_active,must_change_password,team_name,job_title,designation,employment_status,employment_type,date_of_joining,created_at)
VALUES
('Shalini P','shalini.peddineni@gmail.com','8886633119','scrypt$f1fb61f35a70f8c33901c577ed43ddb0$11428ab910e52d81c8740e53bf084257df6071a21d0026d8192ee155b3cb51e67c3efbf30ba9961bde47c916a130bf88bb68d84ee15ca1270e934446f4bde9c9','admin',1,1,'Leadership','Managing Director','Managing Director','Active','Full-time',CURDATE(),NOW()),
('Somasekhar','somasekhar.anigunti@gmail.com','8886633118','scrypt$f1fb61f35a70f8c33901c577ed43ddb0$11428ab910e52d81c8740e53bf084257df6071a21d0026d8192ee155b3cb51e67c3efbf30ba9961bde47c916a130bf88bb68d84ee15ca1270e934446f4bde9c9','employee',1,1,'Leadership','Regional Manager','Regional Manager','Active','Full-time',CURDATE(),NOW()),
('Karthik Peddineni','peddineni.karthik@gmail.com','9620961437','scrypt$f1fb61f35a70f8c33901c577ed43ddb0$11428ab910e52d81c8740e53bf084257df6071a21d0026d8192ee155b3cb51e67c3efbf30ba9961bde47c916a130bf88bb68d84ee15ca1270e934446f4bde9c9','employee',1,1,'Operations','Branch Manager','Branch Manager','Active','Full-time',CURDATE(),NOW()),
('Bhuvaneswari Gadde','peddineni.bhuvana@gmail.com','7731932437','scrypt$f1fb61f35a70f8c33901c577ed43ddb0$11428ab910e52d81c8740e53bf084257df6071a21d0026d8192ee155b3cb51e67c3efbf30ba9961bde47c916a130bf88bb68d84ee15ca1270e934446f4bde9c9','employee',1,1,'Human Resources','HR','HR','Active','Full-time',CURDATE(),NOW())
ON DUPLICATE KEY UPDATE
  full_name=VALUES(full_name),
  phone=VALUES(phone),
  password_hash=VALUES(password_hash),
  role=VALUES(role),
  is_active=1,
  must_change_password=1,
  team_name=VALUES(team_name),
  job_title=VALUES(job_title),
  designation=VALUES(designation),
  employment_status=VALUES(employment_status),
  employment_type=VALUES(employment_type),
  date_of_joining=VALUES(date_of_joining);

-- Clear the old sample assignments first; existing employee IDs and unrelated business records are preserved.
UPDATE employees
SET manager_id=NULL, region_id=NULL, branch_id=NULL
WHERE email IN (
  'shalini.peddineni@gmail.com',
  'somasekhar.anigunti@gmail.com',
  'peddineni.karthik@gmail.com',
  'peddineni.bhuvana@gmail.com'
);

-- Remove legacy sample branch/region only when no other employee is assigned to them.
DELETE b FROM organization_branches b
LEFT JOIN employees e ON e.branch_id=b.id
WHERE LOWER(b.name)='main branch' AND e.id IS NULL;
DELETE r FROM organization_regions r
LEFT JOIN organization_branches b ON b.region_id=r.id
LEFT JOIN employees e ON e.region_id=r.id
WHERE LOWER(r.name)='central region' AND b.id IS NULL AND e.id IS NULL;

-- Reset the canonical region and branch records without deleting unrelated branches/regions.
INSERT INTO organization_regions (name, is_active)
VALUES ('Chittoot', 1)
ON DUPLICATE KEY UPDATE is_active=1;

-- Move non-Chittoor branches out of the way before reserving branch number 001.
-- This avoids unique-key collisions when Chittoor is created or corrected.
UPDATE organization_branches
SET branch_number = branch_number + 1000
WHERE LOWER(name) <> 'chittoor';

INSERT INTO organization_branches (name, branch_code, branch_number, region_id, address, is_active)
SELECT 'Chittoor', 'SFS-001', 1, r.id, 'Chittoor', 1
FROM organization_regions r
WHERE LOWER(r.name)='chittoot'
ON DUPLICATE KEY UPDATE
  branch_code='SFS-001',
  branch_number=1,
  region_id=VALUES(region_id),
  address='Chittoor',
  is_active=1;

-- Safely renumber all branches: Chittoor=001, all other branches follow alphabetically from 002.
UPDATE organization_branches SET branch_number=1 WHERE LOWER(name)='chittoor';
SET @branch_number := 1;
UPDATE organization_branches
SET branch_number = CASE WHEN LOWER(name)='chittoor' THEN 1 ELSE (@branch_number := @branch_number + 1) END
ORDER BY CASE WHEN LOWER(name)='chittoor' THEN 0 ELSE 1 END, name, id;

-- Reapply hierarchy and assignments using joins (avoids MySQL error 1093).
UPDATE employees
SET manager_id=NULL, region_id=NULL, branch_id=NULL
WHERE email IN (
  'shalini.peddineni@gmail.com',
  'somasekhar.anigunti@gmail.com',
  'peddineni.karthik@gmail.com',
  'peddineni.bhuvana@gmail.com'
);

UPDATE organization_regions r
JOIN employees e ON e.email='somasekhar.anigunti@gmail.com'
SET r.regional_manager_id=e.id
WHERE LOWER(r.name)='chittoot';

UPDATE organization_branches b
JOIN employees e ON e.email='peddineni.karthik@gmail.com'
SET b.branch_manager_id=e.id
WHERE LOWER(b.name)='chittoor';

UPDATE employees
SET region_id=NULL, branch_id=NULL, manager_id=NULL, employee_code='SFS000001'
WHERE email='shalini.peddineni@gmail.com';

UPDATE employees target
JOIN organization_regions r ON LOWER(r.name)='chittoot'
JOIN employees md ON md.email='shalini.peddineni@gmail.com'
SET target.region_id=r.id, target.manager_id=md.id, target.branch_id=NULL,
    target.employee_code='SFS000002'
WHERE target.email='somasekhar.anigunti@gmail.com';

UPDATE employees target
JOIN organization_regions r ON LOWER(r.name)='chittoot'
JOIN organization_branches b ON LOWER(b.name)='chittoor'
JOIN employees regional ON regional.email='somasekhar.anigunti@gmail.com'
SET target.region_id=r.id, target.branch_id=b.id, target.manager_id=regional.id,
    target.employee_code='SFS001001'
WHERE target.email='peddineni.karthik@gmail.com';

UPDATE employees target
JOIN employees md ON md.email='shalini.peddineni@gmail.com'
JOIN organization_regions r ON LOWER(r.name)='chittoot'
SET target.region_id=r.id, target.manager_id=md.id, target.branch_id=NULL,
    target.employee_code='SFS000003'
WHERE target.email='peddineni.bhuvana@gmail.com';

-- Align the sequence counters with the codes above. Branch 000 is reserved for company-wide staff.
INSERT INTO employee_code_sequences (branch_number, last_employee_number)
VALUES (0,3),(1,1)
ON DUPLICATE KEY UPDATE last_employee_number=VALUES(last_employee_number);

COMMIT;

-- Verification: expected sample codes are SFS000001, SFS000002, SFS001001, SFS000003.
SELECT e.id,e.full_name,e.email,e.phone,e.employee_code,e.designation,e.role,
       m.full_name AS reports_to,r.name AS region_name,b.name AS branch_name,
       b.branch_number,
       SUBSTRING(e.employee_code,4,3) AS code_branch_number,
       SUBSTRING(e.employee_code,7,3) AS code_employee_number,
       e.must_change_password
FROM employees e
LEFT JOIN employees m ON m.id=e.manager_id
LEFT JOIN organization_regions r ON r.id=e.region_id
LEFT JOIN organization_branches b ON b.id=e.branch_id
WHERE e.email IN (
  'shalini.peddineni@gmail.com',
  'somasekhar.anigunti@gmail.com',
  'peddineni.karthik@gmail.com',
  'peddineni.bhuvana@gmail.com'
)
ORDER BY e.employee_code;
