-- Safe inspection queries for employee Workspace visibility and assigned work.
-- These are SELECT-only. They do not change roles, assignments or business data.
USE sobhakrita;

-- 1) Inspect the employee account and its portal role.
SELECT id, full_name, email, role, is_active, team_name, job_title, manager_id
FROM employees
WHERE LOWER(email) = LOWER('employee@example.com');

-- 2) Confirm the role values and active account counts actually present.
SELECT role, is_active, COUNT(*) AS account_count
FROM employees
GROUP BY role, is_active
ORDER BY role, is_active;

-- 3) Check Leads assigned to this employee. The employee portal deliberately
--    restricts employee application results to assigned_employee_id = own id.
SELECT a.id, a.reference_number, a.customer_name AS lead_name,
       a.product_name, a.status, a.submitted_at
FROM applications a
JOIN employees e ON e.id = a.assigned_employee_id
WHERE LOWER(e.email) = LOWER('employee@example.com')
ORDER BY a.submitted_at DESC;

-- 4) Check Enquiries assigned to this employee. The employee portal filters
--    queries by assigned_employee_id = own id.
SELECT q.id, q.reference_number, q.subject, q.category, q.status,
       q.priority, q.created_at, q.updated_at
FROM queries q
JOIN employees e ON e.id = q.assigned_employee_id
WHERE LOWER(e.email) = LOWER('employee@example.com')
ORDER BY q.updated_at DESC;

-- 5) Count assigned leads and enquiries together to distinguish a missing
--    navigation item from an employee who simply has no assigned records.
SELECT e.id, e.full_name, e.email, e.role, e.is_active,
       (SELECT COUNT(*) FROM applications a WHERE a.assigned_employee_id=e.id) AS assigned_leads,
       (SELECT COUNT(*) FROM queries q WHERE q.assigned_employee_id=e.id) AS assigned_enquiries
FROM employees e
WHERE LOWER(e.email) = LOWER('employee@example.com');

-- 6) Inspect the exact role definition in the live database.
SHOW COLUMNS FROM employees LIKE 'role';

-- IMPORTANT:
-- In this project's employee account model, role is ENUM('employee','admin').
-- The employee Workspace menu is rendered only for role='employee'.
-- There are no separate Sales/Lead/Enquiry permission roles in this codebase.
-- Do not promote someone to admin just to show Workspace. Admin accounts use
-- the administrator navigation and have broader server-side privileges.
-- Leads and Enquiries are further scoped to rows assigned to that employee.
-- Use the administrator portal's assignment workflows rather than direct SQL
-- UPDATEs so assignment history, audit records and notifications are retained.
