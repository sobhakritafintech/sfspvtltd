USE sobhakrita;

-- One-time migration for the confirmed existing Sobhakrita employees table. Back up first.
-- The current table already has team_name, job_title, and manager_id; this adds only missing fields.
ALTER TABLE employees
  ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN employee_code VARCHAR(40) NULL,
  ADD COLUMN employment_type VARCHAR(40) NOT NULL DEFAULT 'Full-time',
  ADD COLUMN date_of_joining DATE NULL,
  ADD COLUMN esic_number VARCHAR(40) NULL,
  ADD COLUMN uan_number VARCHAR(40) NULL,
  ADD COLUMN biography TEXT NULL,
  ADD COLUMN date_of_birth DATE NULL,
  ADD COLUMN gender VARCHAR(40) NULL,
  ADD COLUMN address_line1 VARCHAR(190) NULL,
  ADD COLUMN address_line2 VARCHAR(190) NULL,
  ADD COLUMN city VARCHAR(100) NULL,
  ADD COLUMN state VARCHAR(100) NULL,
  ADD COLUMN postal_code VARCHAR(20) NULL,
  ADD COLUMN emergency_contact_name VARCHAR(120) NULL,
  ADD COLUMN emergency_contact_relationship VARCHAR(80) NULL,
  ADD COLUMN emergency_contact_phone VARCHAR(20) NULL;
