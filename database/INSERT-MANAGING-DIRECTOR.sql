-- Optional one-row seed for the Managing Director account.
-- Replace the email and phone placeholders before executing.
-- Initial password is supplied separately in the handover notes; change it at first sign-in.
INSERT INTO employees (
  full_name, first_name, last_name, email, phone, password_hash,
  role, is_active, must_change_password, team_name, job_title,
  designation, employment_status, role_effective_from, employee_code
)
SELECT
  'Shalini Peddineni', 'Shalini', 'Peddineni',
  'REPLACE_WITH_SHALINI_EMAIL', 'REPLACE_WITH_SHALINI_PHONE',
  'scrypt$6aa9c3ad8176a203df05a94cb63eebe9$d6229b99baafdbabfb51ab92a2e63ad8748ac6f40071610baba2223ad0f39de66c986d9826d7d6738a19e735daaa6f3babf0c1f535c26a04ba74844f3e9d9f5e',
  'admin', 1, 1, 'Leadership', 'Managing Director',
  'Managing Director', 'Active', CURDATE(), NULL
WHERE 'REPLACE_WITH_SHALINI_EMAIL' NOT LIKE 'REPLACE_WITH_%'
  AND 'REPLACE_WITH_SHALINI_PHONE' NOT LIKE 'REPLACE_WITH_%'
  AND NOT EXISTS (
  SELECT 1 FROM employees
  WHERE LOWER(email) = LOWER('REPLACE_WITH_SHALINI_EMAIL')
     OR LOWER(full_name) = LOWER('Shalini Peddineni')
);
