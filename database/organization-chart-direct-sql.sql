-- Sobhakrita Organisation / Team page: direct SQL helpers
-- The new org-chart UI uses employees.team_name, employees.job_title and employees.manager_id.
-- If these columns are already present from migration-employee-team-leave-notifications-and-lenders.sql,
-- NO additional schema migration is required for the Organisation page.

-- 1) Check that the organisation fields exist and inspect current assignments.
SELECT id, full_name, email, role, is_active, team_name, job_title, manager_id
FROM employees
ORDER BY COALESCE(team_name, 'Operations'), manager_id, full_name;

-- 2) View the reporting hierarchy with employee and manager names.
SELECT
  e.id AS employee_id,
  e.full_name AS employee_name,
  e.email AS employee_email,
  COALESCE(e.team_name, 'Operations') AS team_name,
  COALESCE(e.job_title, e.role, 'Employee') AS job_title,
  m.id AS manager_id,
  m.full_name AS manager_name,
  m.email AS manager_email,
  e.is_active
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id
WHERE e.role = 'employee'
ORDER BY COALESCE(e.team_name, 'Operations'), m.full_name, e.full_name;

-- 3) Team headcount summary.
SELECT COALESCE(team_name, 'Operations') AS team_name,
       COUNT(*) AS active_employee_count
FROM employees
WHERE role = 'employee' AND is_active = 1
GROUP BY COALESCE(team_name, 'Operations')
ORDER BY team_name;

-- 4) OPTIONAL: Assign a team and title to a specific employee by email.
-- Replace the email and values before removing the leading -- from the UPDATE.
-- UPDATE employees
-- SET team_name = 'Operations', job_title = 'Loan Processing Executive'
-- WHERE email = 'employee@example.com' AND role = 'employee';

-- 5) OPTIONAL: Set an employee's reporting manager by email.
-- Replace both email addresses before removing the leading -- from the UPDATE.
-- UPDATE employees e
-- JOIN employees m ON m.email = 'manager@example.com' AND m.role IN ('employee', 'admin') AND m.is_active = 1
-- SET e.manager_id = m.id
-- WHERE e.email = 'employee@example.com' AND e.role = 'employee' AND e.id <> m.id;

-- 6) OPTIONAL: Clear an incorrect manager assignment for a specific employee.
-- Replace the email before removing the leading -- from the UPDATE.
-- UPDATE employees SET manager_id = NULL WHERE email = 'employee@example.com' AND role = 'employee';
