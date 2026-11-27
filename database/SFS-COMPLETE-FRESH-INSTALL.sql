-- SOBHAKRITA FINTECH SOLUTIONS — COMPLETE FRESH INSTALL
-- Target: MySQL 8.x / compatible MariaDB on GoDaddy
-- DESTRUCTIVE: this removes all Sobhakrita application tables listed below,
-- including customer/employee/application data, then recreates the current schema.
-- It does NOT DROP the GoDaddy database itself or unrelated tables.
-- Export a full database backup before importing this file.
-- Select the dedicated Sobhakrita database in phpMyAdmin before Import.
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS account_reference_details, application_assignment_history, application_history, applications, audit_logs, auth_sessions, career_application_history, career_applications, career_candidate_documents, career_candidate_workflow, career_candidates, career_interview_panel_members, career_interviews, career_job_postings, career_offer_approvals, career_openings, career_preoffer_documents, career_preoffer_requirements, chat_messages, chat_sessions, customers, document_requests, documents, employee_code_sequences, employee_compensation_history, employee_document_requests, employee_exit_requests, employee_hr_documents, employee_notifications, employee_onboarding_approvals, employee_payouts, employee_promotion_requests, employees, holidays, lead_allocation_rules, lead_followups, lead_management_alerts, lead_management_followups, lead_management_report_runs, lead_management_report_schedules, lead_report_subscriptions, lead_sla_policies, leave_policies, leave_requests, lenders, login_security_attempts, notification_delivery_events, notification_outbox, notification_preferences, notifications, organization_audit_log, organization_branches, organization_regions, password_reset_delivery_events, password_reset_otps, performance_targets, queries, query_messages, users, website_submissions;
SET FOREIGN_KEY_CHECKS=1;


-- ============================================================
-- Core account, application, document, query, HR and session tables
-- ============================================================
-- Sobhakrita Fintech Solutions: fresh-install schema (MySQL 8 / compatible MariaDB)
-- DESTRUCTIVE: drops only tables owned by this application. Export a backup first.
-- Does NOT drop the database or unrelated tables.





CREATE TABLE customers (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 full_name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NULL,
 phone VARCHAR(20) NULL,
 password_hash VARCHAR(255) NULL,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 email_verified_at DATETIME NULL,
 google_sub VARCHAR(255) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 last_login_at DATETIME NULL,
 UNIQUE KEY uq_customers_email (email), UNIQUE KEY uq_customers_phone (phone), UNIQUE KEY uq_customers_google_sub (google_sub),
 KEY idx_customers_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_sessions (
 token_hash CHAR(64) NOT NULL PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 expires_at DATETIME NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_auth_sessions_user (user_type,user_id),
 KEY idx_auth_sessions_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE employees (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 full_name VARCHAR(120) NOT NULL,
 first_name VARCHAR(120) NULL,
 last_name VARCHAR(120) NULL,
 email VARCHAR(190) NOT NULL,
 phone VARCHAR(20) NOT NULL,
 password_hash VARCHAR(255) NOT NULL,
 role ENUM('employee','admin') NOT NULL DEFAULT 'employee',
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 must_change_password TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 last_login_at DATETIME NULL,
 team_name VARCHAR(100) NOT NULL DEFAULT 'Operations',
 job_title VARCHAR(100) NOT NULL DEFAULT 'Employee',
 manager_id BIGINT UNSIGNED NULL,
 employee_code VARCHAR(40) NULL,
 employment_type VARCHAR(40) NOT NULL DEFAULT 'Full-time',
 date_of_joining DATE NULL,
 esic_number VARCHAR(40) NULL,
 uan_number VARCHAR(40) NULL,
 biography TEXT NULL,
 date_of_birth DATE NULL,
 gender VARCHAR(40) NULL,
 address_line1 VARCHAR(190) NULL,
 address_line2 VARCHAR(190) NULL,
 city VARCHAR(100) NULL,
 district VARCHAR(100) NULL,
 mandal VARCHAR(100) NULL,
 state VARCHAR(100) NULL,
 postal_code VARCHAR(20) NULL,
 emergency_contact_name VARCHAR(120) NULL,
 emergency_contact_relationship VARCHAR(80) NULL,
 emergency_contact_phone VARCHAR(20) NULL,
 UNIQUE KEY uq_employees_email (email), UNIQUE KEY uq_employees_phone (phone),
 KEY idx_employees_role_active (role,is_active),
 KEY idx_employee_team (team_name,is_active),
 KEY idx_employee_manager (manager_id),
 CONSTRAINT fk_employee_manager FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lenders (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(160) NOT NULL,
 dsa_code VARCHAR(64) NOT NULL,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_lender_name (name),
 UNIQUE KEY uq_lender_dsa_code (dsa_code),
 KEY idx_lender_active (is_active,name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE applications (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 reference_number VARCHAR(24) NULL,
 customer_id BIGINT UNSIGNED NOT NULL,
 assigned_employee_id BIGINT UNSIGNED NULL,
 lender_id BIGINT UNSIGNED NULL,
 application_type ENUM('loan','insurance') NOT NULL,
 product_name VARCHAR(160) NULL,
 customer_name VARCHAR(120) NOT NULL,
 phone VARCHAR(20) NOT NULL,
 email VARCHAR(190) NULL,
 payload_json JSON NOT NULL,
 encrypted_payload MEDIUMTEXT NULL COMMENT 'AES-256-GCM encrypted applicant KYC and address details',
 status ENUM('Submitted','Assigned','Under Review','Documents Required','Awaiting Customer','Verification','On Hold','Approved','Disbursed','Rejected','Withdrawn','Closed') NOT NULL DEFAULT 'Submitted',
 priority ENUM('Low','Normal','High','Urgent') NOT NULL DEFAULT 'Normal',
 submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 closed_at DATETIME NULL,
 CONSTRAINT fk_app_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
 CONSTRAINT fk_app_employee FOREIGN KEY (assigned_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
 CONSTRAINT fk_app_lender FOREIGN KEY (lender_id) REFERENCES lenders(id) ON DELETE SET NULL,
 UNIQUE KEY uq_application_ref (reference_number),
 KEY idx_app_customer (customer_id,submitted_at), KEY idx_app_assignee (assigned_employee_id,status),
 KEY idx_app_status_date (status,submitted_at), KEY idx_app_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE application_history (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 actor_user_id BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; see actor_user_type',
 actor_user_type ENUM('customer','employee','admin','system') NOT NULL DEFAULT 'system',
 event_type VARCHAR(40) NOT NULL,
 old_value VARCHAR(255) NULL,
 new_value VARCHAR(255) NULL,
 note TEXT NULL,
 visibility ENUM('customer','internal') NOT NULL DEFAULT 'customer',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_hist_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
 KEY idx_hist_app_date (application_id,created_at), KEY idx_hist_actor (actor_user_type,actor_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_requests (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 requested_by BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; see requested_by_type',
 requested_by_type ENUM('customer','employee','admin','system') NOT NULL DEFAULT 'system',
 document_name VARCHAR(160) NOT NULL,
 instructions TEXT NULL,
 due_at DATETIME NULL,
 status ENUM('Requested','Uploaded','Accepted','Rejected') NOT NULL DEFAULT 'Requested',
 reviewed_by BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; see reviewed_by_type',
 reviewed_by_type ENUM('customer','employee','admin','system') NULL,
 review_note TEXT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_docreq_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
 KEY idx_docreq_app_status (application_id,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE documents (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 request_id BIGINT UNSIGNED NULL,
 application_id BIGINT UNSIGNED NULL,
 customer_id BIGINT UNSIGNED NULL,
 category VARCHAR(80) NULL,
 uploaded_by BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; see uploaded_by_type',
 uploaded_by_type ENUM('customer','employee','admin','system') NOT NULL DEFAULT 'customer',
 original_name VARCHAR(255) NOT NULL,
 stored_name VARCHAR(255) NOT NULL,
 storage_path VARCHAR(500) NULL,
 mime_type VARCHAR(100) NOT NULL,
 size_bytes BIGINT UNSIGNED NOT NULL,
 review_status ENUM('Pending','Accepted','Rejected') NOT NULL DEFAULT 'Pending',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_document_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_document_request FOREIGN KEY (request_id) REFERENCES document_requests(id) ON DELETE CASCADE,
 CONSTRAINT fk_document_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
 KEY idx_documents_request (request_id,created_at),
 KEY idx_documents_application (application_id,created_at),
 KEY idx_documents_customer (customer_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE queries (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 reference_number VARCHAR(24) NULL,
 customer_id BIGINT UNSIGNED NOT NULL,
 application_id BIGINT UNSIGNED NULL,
 assigned_employee_id BIGINT UNSIGNED NULL,
 subject VARCHAR(180) NOT NULL,
 category VARCHAR(60) NOT NULL DEFAULT 'General',
 status ENUM('Open','In Progress','Waiting for Customer','Closed') NOT NULL DEFAULT 'Open',
 priority ENUM('Low','Normal','High','Urgent') NOT NULL DEFAULT 'Normal',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 closed_at DATETIME NULL,
 CONSTRAINT fk_query_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
 CONSTRAINT fk_query_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
 CONSTRAINT fk_query_employee FOREIGN KEY (assigned_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
 UNIQUE KEY uq_query_ref (reference_number), KEY idx_query_customer (customer_id,status),
 KEY idx_query_assignee (assigned_employee_id,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE query_messages (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 query_id BIGINT UNSIGNED NOT NULL,
 sender_user_id BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; sender_type identifies account type',
 sender_type ENUM('customer','employee','admin','sobhi','system') NOT NULL,
 message_text TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_qmsg_query FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE CASCADE,
 KEY idx_qmsg_query_date (query_id,created_at), KEY idx_qmsg_sender (sender_type,sender_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_sessions (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 customer_id BIGINT UNSIGNED NOT NULL,
 query_id BIGINT UNSIGNED NULL,
 status ENUM('Open','Closed') NOT NULL DEFAULT 'Open',
 close_consented_at DATETIME NULL,
 started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 closed_at DATETIME NULL,
 CONSTRAINT fk_chat_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
 CONSTRAINT fk_chat_query FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE SET NULL,
 KEY idx_chat_customer_status (customer_id,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_messages (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 session_id BIGINT UNSIGNED NOT NULL,
 sender_user_id BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; sender_type identifies account type',
 sender_type ENUM('customer','sobhi','employee','admin','system') NOT NULL,
 message_text TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_chatmsg_session FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
 KEY idx_chatmsg_session_date (session_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE leave_requests (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 employee_id BIGINT UNSIGNED NOT NULL, manager_id BIGINT UNSIGNED NOT NULL,
 leave_type VARCHAR(40) NOT NULL, start_date DATE NOT NULL, end_date DATE NOT NULL, reason VARCHAR(2000) NOT NULL,
 status ENUM('Pending','Approved','Rejected','Cancelled') NOT NULL DEFAULT 'Pending', remarks VARCHAR(2000) NULL,
 reviewed_by BIGINT UNSIGNED NULL, reviewed_at DATETIME NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_leave_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
 CONSTRAINT fk_leave_manager FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE RESTRICT,
 CONSTRAINT fk_leave_reviewer FOREIGN KEY (reviewed_by) REFERENCES employees(id) ON DELETE SET NULL,
 KEY idx_leave_employee (employee_id,created_at), KEY idx_leave_manager_status (manager_id,status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE employee_notifications (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, employee_id BIGINT UNSIGNED NOT NULL,
 application_id BIGINT UNSIGNED NULL, query_id BIGINT UNSIGNED NULL, event_key VARCHAR(100) NOT NULL, detail VARCHAR(1000) NOT NULL,
 is_read TINYINT(1) NOT NULL DEFAULT 0, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_employee_notification_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
 CONSTRAINT fk_employee_notification_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
 CONSTRAINT fk_employee_notification_query FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE SET NULL,
 KEY idx_employee_notification_unread (employee_id,is_read,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; user_type identifies account type',
 user_type ENUM('customer','employee','admin','system') NOT NULL DEFAULT 'customer',
 application_id BIGINT UNSIGNED NULL,
 query_id BIGINT UNSIGNED NULL,
 channel ENUM('email','sms','in_app') NOT NULL DEFAULT 'in_app',
 event_key VARCHAR(100) NOT NULL,
 status ENUM('Queued','Sent','Failed') NOT NULL DEFAULT 'Queued',
 detail TEXT NULL,
 is_read TINYINT(1) NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sent_at DATETIME NULL,
 CONSTRAINT fk_notif_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
 CONSTRAINT fk_notif_query FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE SET NULL,
 KEY idx_notif_query (query_id), KEY idx_notif_recipient (user_type,user_id,created_at), KEY idx_notif_status_date (status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 actor_user_id BIGINT UNSIGNED NULL COMMENT 'Polymorphic account ID; actor_user_type identifies account type',
 actor_user_type ENUM('customer','employee','admin','system') NOT NULL DEFAULT 'system',
 action VARCHAR(100) NOT NULL,
 entity_type VARCHAR(60) NOT NULL,
 entity_id BIGINT UNSIGNED NULL,
 ip_address VARCHAR(45) NULL,
 details_json JSON NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_audit_entity (entity_type,entity_id,created_at),
 KEY idx_audit_actor_date (actor_user_type,actor_user_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE website_submissions (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 submission_type VARCHAR(40) NOT NULL,
 customer_name VARCHAR(120) NOT NULL,
 phone VARCHAR(20) NOT NULL,
 email VARCHAR(190) NULL,
 payload_json JSON NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_submission_type_date (submission_type,created_at), KEY idx_submission_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Post-install structural checks
SELECT TABLE_NAME FROM information_schema.TABLES
 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN
 ('customers','employees','applications','application_history','document_requests','documents','queries','query_messages','chat_sessions','notifications','audit_logs','website_submissions','chat_messages')
 ORDER BY TABLE_NAME;
SELECT COLUMN_NAME, COLUMN_TYPE FROM information_schema.COLUMNS
 WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='employees' AND COLUMN_NAME IN ('role','must_change_password');

CREATE TABLE employee_payouts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  period_label VARCHAR(80) NOT NULL,
  period_start DATE NOT NULL,
  payment_date DATE NULL,
  gross_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
  net_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('Pending','Paid','On Hold') NOT NULL DEFAULT 'Pending',
  reference VARCHAR(100) NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_employee_payout_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_employee_payout_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT,
  UNIQUE KEY uq_employee_payout_period (employee_id,period_start),
  KEY idx_employee_payout_status (status,payment_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Employee resignation, cancellation and auditable offboarding workflow.
CREATE TABLE IF NOT EXISTS employee_exit_requests (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 employee_id BIGINT UNSIGNED NOT NULL,
 manager_id BIGINT UNSIGNED NOT NULL,
 reason VARCHAR(2000) NOT NULL,
 requested_last_working_day DATE NOT NULL,
 approved_last_working_day DATE NULL,
 status ENUM('Pending','Approved','Rejected','Cancellation Pending','Cancelled','Completed') NOT NULL DEFAULT 'Pending',
 manager_note VARCHAR(2000) NULL,
 reviewed_by BIGINT UNSIGNED NULL,
 reviewed_at DATETIME NULL,
 cancellation_reason VARCHAR(2000) NULL,
 cancellation_requested_at DATETIME NULL,
 cancellation_reviewed_by BIGINT UNSIGNED NULL,
 cancellation_reviewed_at DATETIME NULL,
 offboarded_at DATETIME NULL,
 credentials_cleaned_at DATETIME NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_exit_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT,
 CONSTRAINT fk_exit_manager FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE RESTRICT,
 CONSTRAINT fk_exit_reviewer FOREIGN KEY (reviewed_by) REFERENCES employees(id) ON DELETE SET NULL,
 CONSTRAINT fk_exit_cancel_reviewer FOREIGN KEY (cancellation_reviewed_by) REFERENCES employees(id) ON DELETE SET NULL,
 KEY idx_exit_employee_status (employee_id,status),
 KEY idx_exit_manager_status (manager_id,status),
 KEY idx_exit_due (status,approved_last_working_day,offboarded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_assignment_history (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 previous_employee_id BIGINT UNSIGNED NULL,
 new_employee_id BIGINT UNSIGNED NULL,
 changed_by BIGINT UNSIGNED NULL,
 changed_by_type ENUM('employee','admin','system') NOT NULL DEFAULT 'system',
 reason VARCHAR(500) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_assignment_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_assignment_previous FOREIGN KEY (previous_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
 CONSTRAINT fk_assignment_new FOREIGN KEY (new_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
 KEY idx_assignment_app_date (application_id,created_at),
 KEY idx_assignment_previous (previous_employee_id,created_at),
 KEY idx_assignment_new (new_employee_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Employee compensation and HR document library
CREATE TABLE employee_compensation_history (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, employee_id BIGINT UNSIGNED NOT NULL, annual_ctc DECIMAL(14,2) NOT NULL, monthly_ctc DECIMAL(14,2) NOT NULL, effective_from DATE NOT NULL, change_reason VARCHAR(200) NULL, created_by BIGINT UNSIGNED NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_employee_comp_history_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE, CONSTRAINT fk_employee_comp_history_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT, KEY idx_employee_compensation_latest (employee_id,effective_from,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE employee_hr_documents (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, employee_id BIGINT UNSIGNED NOT NULL, category VARCHAR(80) NOT NULL, title VARCHAR(160) NOT NULL, original_name VARCHAR(255) NOT NULL, stored_name VARCHAR(255) NOT NULL, mime_type VARCHAR(100) NOT NULL, size_bytes BIGINT UNSIGNED NOT NULL, uploaded_by BIGINT UNSIGNED NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_employee_hr_doc_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE, CONSTRAINT fk_employee_hr_doc_uploader FOREIGN KEY (uploaded_by) REFERENCES employees(id) ON DELETE RESTRICT, KEY idx_employee_hr_doc_owner (employee_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Organization roles, branches and designation access
-- Source migration: migration-organization-roles-and-branches.sql
-- ============================================================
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


-- ============================================================
-- Employee code sequence and Chittoor branch numbering
-- Source migration: migration-employee-code-format.sql
-- ============================================================
-- Sobhakrita employee code format: SFS + 3-digit branch number + 3-digit employee number.
-- Example: SFS001001 = branch 001, employee 001.
-- Run AFTER migration-organization-roles-and-branches.sql. Back up first.
-- Chittoor is assigned branch number 001; existing branches are renumbered deterministically with Chittoor first.

-- regional_manager_id intentionally remains BIGINT UNSIGNED because it is a foreign key to employees.id.
-- Do not change it to VARCHAR just because employee_code is human-readable; store the employee ID as the relationship key.
ALTER TABLE organization_branches ADD COLUMN branch_number INT UNSIGNED NULL;

-- Canonical region and branch requested for the initial organization setup.
INSERT INTO organization_regions (name, is_active)
SELECT 'Chittoor', 1
WHERE NOT EXISTS (SELECT 1 FROM organization_regions WHERE LOWER(name) = 'chittoor');

INSERT INTO organization_branches (name, branch_code, region_id, address, is_active)
SELECT 'Chittoor', 'SFS-001', r.id, 'Chittoor', 1
FROM organization_regions r
WHERE LOWER(r.name) = 'chittoor'
  AND NOT EXISTS (SELECT 1 FROM organization_branches WHERE LOWER(name) = 'chittoor');

-- Ensure an existing Chittoor branch uses the requested region and canonical branch code.
UPDATE organization_branches b
JOIN organization_regions r ON LOWER(r.name) = 'chittoor'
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


-- ============================================================
-- Complete application lifecycle status values
-- Source migration: migration-application-lifecycle-statuses.sql
-- ============================================================
-- Sobhakrita application lifecycle status expansion
-- Back up the database before applying. Existing status values are preserved.
-- Run once against the existing application database before deploying the updated portal.
ALTER TABLE applications
  MODIFY COLUMN status ENUM('Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Agreement Pending','Disbursal in Progress','Disbursed','Rejected','Withdrawn','Closed') NOT NULL DEFAULT 'Submitted';


-- ============================================================
-- Leave policies and holiday calendar defaults
-- Source migration: migration-leave-policy-holiday-calendar.sql
-- ============================================================
-- Sobhakrita leave policy and annual holiday calendar configuration.
-- Run once in MySQL Workbench against the existing `sobhakrita` database.
-- This creates configuration tables only; it does not alter employee or leave-request records.

CREATE TABLE IF NOT EXISTS leave_policies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  leave_type VARCHAR(80) NOT NULL,
  annual_days DECIMAL(7,2) NULL,
  prorate_by_joining_date TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_leave_policies_type (leave_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO leave_policies (leave_type, annual_days, prorate_by_joining_date, is_active, sort_order)
VALUES
  ('Casual Leave', 12, 1, 1, 0),
  ('Sick Leave', 12, 1, 1, 1),
  ('Earned Leave', 15, 1, 1, 2),
  ('Unpaid Leave', NULL, 0, 1, 3)
ON DUPLICATE KEY UPDATE leave_type = VALUES(leave_type);

CREATE TABLE IF NOT EXISTS holidays (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  holiday_date DATE NOT NULL,
  holiday_name VARCHAR(160) NOT NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_holidays_date (holiday_date),
  KEY idx_holidays_date (holiday_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep the existing portal's standard holiday defaults for 2026.
INSERT INTO holidays (holiday_date, holiday_name)
VALUES
  ('2026-01-26', 'Republic Day'),
  ('2026-05-01', 'May Day'),
  ('2026-08-15', 'Independence Day'),
  ('2026-10-02', 'Gandhi Jayanti'),
  ('2026-12-25', 'Christmas')
ON DUPLICATE KEY UPDATE holiday_name = VALUES(holiday_name);


-- ============================================================
-- Encrypted account reference details
-- Source migration: migration-account-reference-details.sql
-- ============================================================
-- Account reference details for KYC and employee payout bank information.
-- Values are encrypted by the application before they are written to this table.
-- This migration does NOT integrate with UIDAI, banks, NPCI, or any OTP service.
CREATE TABLE IF NOT EXISTS account_reference_details (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  account_type ENUM('customer','employee') NOT NULL,
  account_id BIGINT UNSIGNED NOT NULL,
  encrypted_details LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_account_reference_owner (account_type, account_id),
  KEY idx_account_reference_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Password reset and notification outbox tables
-- Source migration: migration-auth-notifications.sql
-- ============================================================
-- Sobhakrita authentication recovery and notification infrastructure.
-- Run once on the existing production database after taking a backup.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS password_reset_otps (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 challenge_hash CHAR(64) NOT NULL,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 otp_hash CHAR(64) NOT NULL,
 delivery_method ENUM('email','mobile','both') NOT NULL,
 mobile_channel ENUM('sms','whatsapp') NULL,
 expires_at DATETIME NOT NULL,
 attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
 max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,
 resend_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
 last_sent_at DATETIME NOT NULL,
 verified_at DATETIME NULL,
 reset_token_hash CHAR(64) NULL,
 reset_expires_at DATETIME NULL,
 consumed_at DATETIME NULL,
 request_ip_hash CHAR(64) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_password_reset_challenge (challenge_hash),
 KEY idx_password_reset_user_created (user_type,user_id,created_at),
 KEY idx_password_reset_expiry (expires_at),
 KEY idx_password_reset_token (reset_token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 email_enabled TINYINT(1) NOT NULL DEFAULT 1,
 sms_enabled TINYINT(1) NOT NULL DEFAULT 0,
 whatsapp_enabled TINYINT(1) NOT NULL DEFAULT 0,
 in_app_enabled TINYINT(1) NOT NULL DEFAULT 1,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_notification_preferences_user (user_type,user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_outbox (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 user_type ENUM('customer','employee','admin') NOT NULL,
 event_key VARCHAR(120) NOT NULL,
 channel ENUM('email','sms','whatsapp') NOT NULL,
 recipient VARCHAR(190) NOT NULL,
 subject VARCHAR(255) NULL,
 message TEXT NOT NULL,
 application_id BIGINT UNSIGNED NULL,
 query_id BIGINT UNSIGNED NULL,
 status ENUM('queued','processing','sent','failed') NOT NULL DEFAULT 'queued',
 attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
 next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sent_at DATETIME NULL,
 last_error VARCHAR(1000) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_outbox_queue (status,next_attempt_at,id),
 KEY idx_outbox_user (user_type,user_id,created_at),
 KEY idx_outbox_event (event_key,created_at),
 KEY idx_outbox_app (application_id),
 KEY idx_outbox_query (query_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verification timestamp columns are added conditionally by migration-auth-security-v2.sql
-- to remain compatible with MySQL 8.x and MariaDB.

CREATE TABLE IF NOT EXISTS notification_delivery_events (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 outbox_id BIGINT UNSIGNED NOT NULL,
 event_type VARCHAR(40) NOT NULL,
 provider_message_id VARCHAR(190) NULL,
 payload JSON NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_delivery_outbox (outbox_id,created_at),
 CONSTRAINT fk_delivery_outbox FOREIGN KEY (outbox_id) REFERENCES notification_outbox(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Login security and delivery audit tables
-- Source migration: migration-auth-security-v2.sql
-- ============================================================
-- Sobhakrita OTP delivery tracking and persistent login lockouts.
-- Back up the database before applying. Compatible with MySQL 8.x / MariaDB.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS notification_delivery_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  outbox_id BIGINT UNSIGNED NOT NULL,
  event_type VARCHAR(40) NOT NULL,
  provider_message_id VARCHAR(190) NULL,
  payload JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_delivery_outbox (outbox_id,created_at),
  CONSTRAINT fk_delivery_outbox FOREIGN KEY (outbox_id) REFERENCES notification_outbox(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_delivery_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  user_type ENUM('customer','employee') NOT NULL,
  channel ENUM('email','whatsapp') NOT NULL,
  challenge_hash CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_recovery_delivery_user_channel_time (user_type,user_id,channel,created_at),
  KEY idx_recovery_delivery_challenge (challenge_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_security_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_type ENUM('customer','employee') NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_login_security_user (user_type,user_id),
  KEY idx_login_security_lock (locked_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SMS is disabled by policy; preserve the column for backward compatibility but default it off.
ALTER TABLE notification_preferences MODIFY sms_enabled TINYINT(1) NOT NULL DEFAULT 0;
UPDATE notification_preferences SET sms_enabled=0;

-- Add verification timestamps only when missing (MySQL-compatible conditional DDL).
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE customers ADD COLUMN phone_verified_at DATETIME NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customers' AND column_name='phone_verified_at');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE employees ADD COLUMN email_verified_at DATETIME NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='employees' AND column_name='email_verified_at');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;
SET @sfs_ddl = (SELECT IF(COUNT(*)=0,'ALTER TABLE employees ADD COLUMN phone_verified_at DATETIME NULL','SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='employees' AND column_name='phone_verified_at');
PREPARE sfs_stmt FROM @sfs_ddl; EXECUTE sfs_stmt; DEALLOCATE PREPARE sfs_stmt;


-- ============================================================
-- Career ATS job, candidate, application and interview tables
-- Source migration: migration-career-management-ats.sql
-- ============================================================
-- Sobhakrita Career Management / ATS schema
-- Apply once using MySQL Workbench before enabling Career Management.
-- Configure CAREER_IDENTITY_HMAC_KEY (32+ random characters) in hosting secrets.
CREATE TABLE IF NOT EXISTS career_job_postings (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 job_code VARCHAR(32) NOT NULL UNIQUE,
 title VARCHAR(180) NOT NULL,
 department VARCHAR(120) NULL,
 location VARCHAR(180) NULL,
 employment_type VARCHAR(50) NOT NULL DEFAULT 'Full-time',
 experience_min DECIMAL(4,1) NULL,
 experience_max DECIMAL(4,1) NULL,
 openings INT UNSIGNED NOT NULL DEFAULT 1,
 description MEDIUMTEXT NOT NULL,
 qualifications TEXT NULL,
 salary_range VARCHAR(120) NULL,
 hiring_manager_id BIGINT UNSIGNED NULL,
 status ENUM('Draft','Pending Approval','Published','Paused','Closed','Archived') NOT NULL DEFAULT 'Draft',
 publish_at DATETIME NULL,
 close_at DATETIME NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 updated_by BIGINT UNSIGNED NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_career_job_status_dates(status,publish_at,close_at),
 CONSTRAINT fk_career_job_creator FOREIGN KEY(created_by) REFERENCES employees(id),
 CONSTRAINT fk_career_job_updater FOREIGN KEY(updated_by) REFERENCES employees(id) ON DELETE SET NULL,
 CONSTRAINT fk_career_job_manager FOREIGN KEY(hiring_manager_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS career_candidates (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 candidate_code VARCHAR(32) NOT NULL UNIQUE,
 full_name VARCHAR(160) NOT NULL,
 email VARCHAR(254) NULL,
 mobile VARCHAR(15) NOT NULL,
 current_location VARCHAR(180) NULL,
 experience VARCHAR(80) NULL,
 aadhaar_match_hash CHAR(64) NOT NULL,
 mobile_match_hash CHAR(64) NOT NULL,
 identity_verified TINYINT(1) NOT NULL DEFAULT 0,
 consent_at DATETIME NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_candidate_aadhaar_hash(aadhaar_match_hash),
 UNIQUE KEY uq_candidate_mobile_hash(mobile_match_hash),
 KEY idx_candidate_name(full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS career_applications (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_number VARCHAR(40) NOT NULL UNIQUE,
 job_id BIGINT UNSIGNED NOT NULL,
 candidate_id BIGINT UNSIGNED NOT NULL,
 stage ENUM('Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn') NOT NULL DEFAULT 'Received',
 status ENUM('Open','Closed') NOT NULL DEFAULT 'Open',
 resume_path VARCHAR(500) NULL,
 resume_original_name VARCHAR(255) NULL,
 resume_mime_type VARCHAR(120) NULL,
 resume_size_bytes INT UNSIGNED NULL,
 cover_note TEXT NULL,
 rejection_reason VARCHAR(1000) NULL,
 source VARCHAR(40) NOT NULL DEFAULT 'Careers Website',
 submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 closed_at DATETIME NULL,
 KEY idx_career_application_job_stage(job_id,stage,status,submitted_at),
 KEY idx_career_application_candidate(candidate_id,submitted_at),
 CONSTRAINT fk_career_application_job FOREIGN KEY(job_id) REFERENCES career_job_postings(id),
 CONSTRAINT fk_career_application_candidate FOREIGN KEY(candidate_id) REFERENCES career_candidates(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS career_application_history (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 from_stage VARCHAR(50) NULL,
 to_stage VARCHAR(50) NOT NULL,
 action_note VARCHAR(2000) NULL,
 actor_employee_id BIGINT UNSIGNED NULL,
 actor_label VARCHAR(120) NOT NULL DEFAULT 'Candidate',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_career_history_app(application_id,created_at),
 CONSTRAINT fk_career_history_app FOREIGN KEY(application_id) REFERENCES career_applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_career_history_actor FOREIGN KEY(actor_employee_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS career_interviews (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 round_name VARCHAR(120) NOT NULL,
 scheduled_at DATETIME NULL,
 interviewer_employee_id BIGINT UNSIGNED NULL,
 status ENUM('Scheduled','Completed','Cancelled','No Show') NOT NULL DEFAULT 'Scheduled',
 feedback TEXT NULL,
 rating TINYINT UNSIGNED NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_career_interview_app(application_id,scheduled_at),
 CONSTRAINT fk_career_interview_app FOREIGN KEY(application_id) REFERENCES career_applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_career_interview_interviewer FOREIGN KEY(interviewer_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
 CONSTRAINT fk_career_interview_creator FOREIGN KEY(created_by) REFERENCES employees(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Career interview panel membership
-- Source migration: migration-career-interview-panel.sql
-- ============================================================
-- Career interview panel support. Run once against the application database.
CREATE TABLE IF NOT EXISTS career_interview_panel_members (
  interview_id BIGINT UNSIGNED NOT NULL,
  employee_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (interview_id, employee_id),
  KEY idx_career_interview_panel_employee (employee_id),
  CONSTRAINT fk_career_interview_panel_round FOREIGN KEY (interview_id) REFERENCES career_interviews(id) ON DELETE CASCADE,
  CONSTRAINT fk_career_interview_panel_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Older records with feedback were saved as Scheduled because the form defaulted to Scheduled.
-- Preserve their feedback and correct their completion state.
UPDATE career_interviews SET status='Completed'
WHERE status='Scheduled' AND feedback IS NOT NULL AND TRIM(feedback)<>'';


-- ============================================================
-- Candidate appointment/offer letter storage metadata
-- Source migration: migration-career-candidate-documents.sql
-- ============================================================

-- Career pre-offer document checklist and Managing Director salary approval.
-- These three tables are referenced by the active Node.js career workflow.
CREATE TABLE career_preoffer_requirements (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 document_title VARCHAR(160) NOT NULL,
 is_mandatory TINYINT(1) NOT NULL DEFAULT 1,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_preoffer_requirement_application (application_id,id),
 CONSTRAINT fk_preoffer_requirement_application FOREIGN KEY (application_id) REFERENCES career_applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_preoffer_requirement_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE career_preoffer_documents (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 requirement_id BIGINT UNSIGNED NULL,
 document_title VARCHAR(160) NOT NULL,
 original_name VARCHAR(255) NOT NULL,
 stored_name VARCHAR(120) NOT NULL,
 mime_type VARCHAR(120) NOT NULL,
 size_bytes INT UNSIGNED NOT NULL,
 uploaded_by BIGINT UNSIGNED NOT NULL,
 upload_source VARCHAR(80) NOT NULL DEFAULT 'Candidate Uploaded',
 verification_status ENUM('Pending','Verified','Rejected','Needs Clarification') NOT NULL DEFAULT 'Pending',
 verification_note VARCHAR(1500) NULL,
 verified_by BIGINT UNSIGNED NULL,
 verified_at DATETIME NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_preoffer_document_stored_name (stored_name),
 KEY idx_preoffer_document_application (application_id,created_at),
 KEY idx_preoffer_document_requirement (requirement_id,id),
 CONSTRAINT fk_preoffer_document_application FOREIGN KEY (application_id) REFERENCES career_applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_preoffer_document_requirement FOREIGN KEY (requirement_id) REFERENCES career_preoffer_requirements(id) ON DELETE SET NULL,
 CONSTRAINT fk_preoffer_document_uploader FOREIGN KEY (uploaded_by) REFERENCES employees(id) ON DELETE RESTRICT,
 CONSTRAINT fk_preoffer_document_verifier FOREIGN KEY (verified_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE career_offer_approvals (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 annual_ctc DECIMAL(14,2) NOT NULL,
 monthly_ctc DECIMAL(14,2) NOT NULL,
 fixed_pay DECIMAL(14,2) NOT NULL,
 variable_pay DECIMAL(14,2) NOT NULL DEFAULT 0,
 notes VARCHAR(2500) NULL,
 status ENUM('Pending MD Approval','Approved','Rejected') NOT NULL DEFAULT 'Pending MD Approval',
 submitted_by BIGINT UNSIGNED NOT NULL,
 reviewed_by BIGINT UNSIGNED NULL,
 reviewed_at DATETIME NULL,
 review_note VARCHAR(2000) NULL,
 submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_career_offer_application (application_id,status,id),
 KEY idx_career_offer_status (status,submitted_at),
 CONSTRAINT fk_career_offer_application FOREIGN KEY (application_id) REFERENCES career_applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_career_offer_submitter FOREIGN KEY (submitted_by) REFERENCES employees(id) ON DELETE RESTRICT,
 CONSTRAINT fk_career_offer_reviewer FOREIGN KEY (reviewed_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Candidate appointment / offer letters generated by HR.
-- Apply once after migration-career-management-ats.sql.
CREATE TABLE IF NOT EXISTS career_candidate_documents (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 application_id BIGINT UNSIGNED NOT NULL,
 document_type VARCHAR(60) NOT NULL,
 title VARCHAR(180) NOT NULL,
 original_name VARCHAR(255) NOT NULL,
 stored_name VARCHAR(120) NOT NULL UNIQUE,
 mime_type VARCHAR(120) NOT NULL DEFAULT 'application/pdf',
 size_bytes INT UNSIGNED NOT NULL,
 issued_by BIGINT UNSIGNED NOT NULL,
 effective_date DATE NULL,
 reference_number VARCHAR(100) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_candidate_documents_application(application_id,created_at),
 CONSTRAINT fk_candidate_documents_application FOREIGN KEY(application_id) REFERENCES career_applications(id) ON DELETE CASCADE,
 CONSTRAINT fk_candidate_documents_issuer FOREIGN KEY(issued_by) REFERENCES employees(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Career resume metadata fields
-- Source migration: migration-career-resume-uploads.sql
-- ============================================================
-- Apply once after migration-career-management-ats.sql.
-- Adds the fields used by secure binary CV uploads and candidate profile details.
-- Uses information_schema checks for compatibility with MySQL/MariaDB hosting.
DELIMITER $$
DROP PROCEDURE IF EXISTS sfs_add_career_column_if_missing$$
CREATE PROCEDURE sfs_add_career_column_if_missing(
  IN p_table VARCHAR(64), IN p_column VARCHAR(64), IN p_definition TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_table AND COLUMN_NAME = p_column
  ) THEN
    SET @sfs_career_ddl = CONCAT('ALTER TABLE `', REPLACE(p_table,'`','``'), '` ADD COLUMN `', REPLACE(p_column,'`','``'), '` ', p_definition);
    PREPARE sfs_career_stmt FROM @sfs_career_ddl;
    EXECUTE sfs_career_stmt;
    DEALLOCATE PREPARE sfs_career_stmt;
  END IF;
END$$
CALL sfs_add_career_column_if_missing('career_applications','resume_original_name','VARCHAR(255) NULL')$$
CALL sfs_add_career_column_if_missing('career_applications','resume_mime_type','VARCHAR(120) NULL')$$
CALL sfs_add_career_column_if_missing('career_applications','resume_size_bytes','INT UNSIGNED NULL')$$
CALL sfs_add_career_column_if_missing('career_candidates','current_location','VARCHAR(180) NULL')$$
CALL sfs_add_career_column_if_missing('career_candidates','experience','VARCHAR(80) NULL')$$
DROP PROCEDURE IF EXISTS sfs_add_career_column_if_missing$$
DELIMITER ;


-- ============================================================
-- HR recruitment openings and workflow
-- Source migration: migration-hr-careers-workflow.sql
-- ============================================================
-- HR-owned job openings and recruitment pipeline.
-- Run once. Existing website_submissions are preserved and linked by ID in the pipeline table.
CREATE TABLE IF NOT EXISTS career_openings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  department VARCHAR(120) NULL,
  location VARCHAR(160) NOT NULL DEFAULT 'Chittoor, Andhra Pradesh',
  employment_type VARCHAR(60) NOT NULL DEFAULT 'Full-time',
  description TEXT NOT NULL,
  qualifications TEXT NULL,
  closing_date DATE NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_career_openings_published (is_published, closing_date),
  CONSTRAINT fk_career_opening_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS career_candidate_workflow (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  stage VARCHAR(60) NOT NULL DEFAULT 'Applied',
  interview_at DATETIME NULL,
  assigned_interviewer VARCHAR(160) NULL,
  notes TEXT NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_career_candidate_submission (submission_id),
  KEY idx_career_candidate_stage (stage, updated_at),
  CONSTRAINT fk_career_candidate_updater FOREIGN KEY (updated_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Employee HR document request workflow
-- Source migration: migration-employee-document-requests.sql
-- ============================================================
-- Employee-to-HR document request workflow.
-- Run once against the Sobhakrita database after taking a backup.
CREATE TABLE IF NOT EXISTS employee_document_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  document_type VARCHAR(80) NOT NULL,
  notes VARCHAR(1000) NOT NULL,
  status ENUM('Pending','In Progress','Fulfilled','Rejected') NOT NULL DEFAULT 'Pending',
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fulfilled_document_id BIGINT UNSIGNED NULL,
  fulfilled_by BIGINT UNSIGNED NULL,
  fulfilled_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_employee_document_request_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_employee_document_request_document FOREIGN KEY (fulfilled_document_id) REFERENCES employee_hr_documents(id) ON DELETE SET NULL,
  CONSTRAINT fk_employee_document_request_fulfiller FOREIGN KEY (fulfilled_by) REFERENCES employees(id) ON DELETE SET NULL,
  KEY idx_employee_document_request_status (status, requested_at),
  KEY idx_employee_document_request_owner (employee_id, requested_at),
  KEY idx_employee_document_request_type_status (employee_id, document_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Employee promotion workflow
-- Source migration: migration-employee-promotion-workflow.sql
-- ============================================================
-- Promotion workflow: Branch Manager -> Regional Manager -> Managing Director.
-- Apply once after migration-organization-roles-and-branches.sql.
CREATE TABLE IF NOT EXISTS employee_promotion_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  requested_by BIGINT UNSIGNED NOT NULL,
  branch_id BIGINT UNSIGNED NULL,
  region_id BIGINT UNSIGNED NULL,
  current_designation VARCHAR(60) NOT NULL,
  proposed_designation VARCHAR(60) NOT NULL,
  proposed_annual_ctc DECIMAL(14,2) NULL,
  reason VARCHAR(2000) NOT NULL,
  status ENUM('Pending Regional Review','Pending MD Approval','Approved','Rejected') NOT NULL DEFAULT 'Pending Regional Review',
  regional_manager_id BIGINT UNSIGNED NULL,
  regional_reviewed_by BIGINT UNSIGNED NULL,
  regional_reviewed_at DATETIME NULL,
  regional_note VARCHAR(2000) NULL,
  md_reviewed_by BIGINT UNSIGNED NULL,
  md_reviewed_at DATETIME NULL,
  md_note VARCHAR(2000) NULL,
  effective_date DATE NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_promotion_status_region (status, region_id, created_at),
  KEY idx_promotion_employee (employee_id, created_at),
  CONSTRAINT fk_promotion_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_promotion_requester FOREIGN KEY (requested_by) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_promotion_branch FOREIGN KEY (branch_id) REFERENCES organization_branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_promotion_region FOREIGN KEY (region_id) REFERENCES organization_regions(id) ON DELETE SET NULL,
  CONSTRAINT fk_promotion_regional_manager FOREIGN KEY (regional_manager_id) REFERENCES employees(id) ON DELETE SET NULL,
  CONSTRAINT fk_promotion_regional_reviewer FOREIGN KEY (regional_reviewed_by) REFERENCES employees(id) ON DELETE SET NULL,
  CONSTRAINT fk_promotion_md_reviewer FOREIGN KEY (md_reviewed_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- HR issuance stage for approved promotion requests
-- Source migration: migration-hr-promotion-issuance.sql
-- ============================================================
-- HR issuance stage for approved promotion / compensation revision requests.
-- Apply once AFTER database/migration-employee-promotion-workflow.sql.
-- This migration preserves existing promotion requests and adds HR review metadata.

ALTER TABLE employee_promotion_requests
  MODIFY COLUMN status ENUM(
    'Pending Regional Review',
    'Pending MD Approval',
    'Pending HR Review',
    'Approved',
    'Rejected'
  ) NOT NULL DEFAULT 'Pending Regional Review',
  ADD COLUMN hr_reviewed_by BIGINT UNSIGNED NULL AFTER md_note,
  ADD COLUMN hr_reviewed_at DATETIME NULL AFTER hr_reviewed_by,
  ADD COLUMN hr_note VARCHAR(2000) NULL AFTER hr_reviewed_at,
  ADD KEY idx_promotion_hr_issuance (status, hr_reviewed_at),
  ADD CONSTRAINT fk_promotion_hr_reviewer
    FOREIGN KEY (hr_reviewed_by) REFERENCES employees(id) ON DELETE SET NULL;


-- ============================================================
-- MD onboarding approval workflow
-- Source migration: migration-employee-onboarding-approval.sql
-- ============================================================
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


-- ============================================================
-- Scheduled management report schedules and runs
-- Source migration: migration-scheduled-management-reports-v2.sql
-- ============================================================
-- Sobhakrita Scheduled Management Reports v2
-- Run after migration-lead-operations-intelligence.sql and
-- migration-lead-report-recipients.sql. Safe to re-run.

CREATE TABLE IF NOT EXISTS lead_management_report_schedules (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_by BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  report_types TEXT NOT NULL,
  frequency ENUM('daily','weekly','monthly') NOT NULL DEFAULT 'weekly',
  run_time TIME NOT NULL DEFAULT '09:00:00',
  day_of_week TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '0=Sunday ... 6=Saturday',
  day_of_month TINYINT UNSIGNED NOT NULL DEFAULT 1,
  output_format ENUM('excel','pdf','both') NOT NULL DEFAULT 'both',
  recipient_emails TEXT NULL COMMENT 'Additional recipients; schedule owner is always included',
  scope_type ENUM('all','region','branch') NOT NULL DEFAULT 'all',
  scope_id BIGINT UNSIGNED NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('Active','Paused') NOT NULL DEFAULT 'Active',
  next_run_at DATETIME NULL COMMENT 'Stored in UTC',
  retry_at DATETIME NULL COMMENT 'Stored in UTC',
  retry_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_run_at DATETIME NULL,
  last_success_at DATETIME NULL,
  last_error VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sfs_report_schedule_due (enabled,status,next_run_at,retry_at),
  KEY idx_sfs_report_schedule_owner (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_management_report_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  schedule_id BIGINT UNSIGNED NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  schedule_name VARCHAR(100) NOT NULL,
  frequency VARCHAR(16) NOT NULL,
  report_types TEXT NOT NULL,
  format VARCHAR(16) NOT NULL,
  recipient_emails TEXT NULL,
  status ENUM('Processing','Sent','Retrying','Failed') NOT NULL DEFAULT 'Processing',
  attempt_number TINYINT UNSIGNED NOT NULL DEFAULT 1,
  recipient_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  row_count INT UNSIGNED NOT NULL DEFAULT 0,
  started_at DATETIME NOT NULL,
  completed_at DATETIME NULL,
  error_message VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  KEY idx_sfs_report_runs_schedule_date (schedule_id,started_at),
  KEY idx_sfs_report_runs_status_date (status,started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Convert existing single weekly/monthly subscription into an independent
-- schedule, preserving its additional recipient list where available.
INSERT INTO lead_management_report_schedules
  (created_by,name,report_types,frequency,run_time,day_of_week,day_of_month,output_format,recipient_emails,scope_type,enabled,status,next_run_at)
SELECT s.employee_id,
       CONCAT('Migrated ',UPPER(LEFT(s.frequency,1)),SUBSTRING(s.frequency,2),' lead summary'),
       '["lead_summary"]',s.frequency,'09:00:00',1,1,'both',
       COALESCE(s.recipient_emails,''),'all',s.enabled,
       IF(s.enabled=1,'Active','Paused'),
       IF(s.enabled=1,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY),NULL)
FROM lead_report_subscriptions s
WHERE NOT EXISTS (
  SELECT 1 FROM lead_management_report_schedules n
  WHERE n.created_by=s.employee_id
    AND n.name=CONCAT('Migrated ',UPPER(LEFT(s.frequency,1)),SUBSTRING(s.frequency,2),' lead summary')
);

-- The new scheduler owns report delivery after migration. Disable the legacy
-- single-subscription runner to prevent duplicate emails.
UPDATE lead_report_subscriptions SET enabled=0,next_run_at=NULL WHERE enabled=1;

SHOW TABLES LIKE 'lead_management_report_schedules';
SHOW TABLES LIKE 'lead_management_report_runs';


-- ============================================================
-- Lead operations, SLA, allocation, follow-up and alert tables
-- Source migration: migration-lead-operations-intelligence.sql
-- ============================================================
-- ============================================================================
-- SFS Lead Operations & Intelligence — additive migration
-- Target: MySQL-compatible database; run after organization/branch migration
-- and the lead snapshot migration.
-- BACK UP THE DATABASE FIRST.
--
-- MySQL 26.10 does not support ALTER TABLE ADD COLUMN IF NOT EXISTS.
-- Therefore the two ALTER TABLE statements below are ONE-TIME plain ADD COLUMN
-- operations. Do not rerun this file after a successful execution.
-- New tables use CREATE TABLE IF NOT EXISTS; seed rows use INSERT IGNORE.
-- No triggers or dynamic PREPARE statements are required: application code
-- explicitly writes the first-assignment snapshots in all assignment paths.
-- This migration does not drop or rewrite existing application/customer/
-- employee records, application history, assignment history or snapshots.
-- ============================================================================
SET NAMES utf8mb4;

ALTER TABLE applications
  ADD COLUMN lead_source VARCHAR(40) NOT NULL DEFAULT 'Unknown',
  ADD COLUMN lead_source_detail VARCHAR(160) NULL,
  ADD COLUMN lost_reason VARCHAR(80) NULL,
  ADD COLUMN lost_reason_note VARCHAR(1000) NULL,
  ADD COLUMN stage_entered_at DATETIME NULL,
  ADD COLUMN sla_due_at DATETIME NULL,
  ADD COLUMN sla_breached_at DATETIME NULL,
  ADD COLUMN last_customer_contact_at DATETIME NULL,
  ADD COLUMN next_followup_at DATETIME NULL;

ALTER TABLE website_submissions
  ADD COLUMN lead_source VARCHAR(40) NOT NULL DEFAULT 'Website',
  ADD COLUMN lead_source_detail VARCHAR(160) NULL;

CREATE TABLE IF NOT EXISTS lead_sla_policies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  status_name VARCHAR(60) NOT NULL,
  target_hours INT UNSIGNED NOT NULL DEFAULT 24,
  escalation_hours INT UNSIGNED NOT NULL DEFAULT 4,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_lead_sla_status (status_name),
  CONSTRAINT fk_lead_sla_updated_by FOREIGN KEY (updated_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_allocation_rules (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  scope_type ENUM('global','region','branch') NOT NULL DEFAULT 'global',
  scope_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
  strategy ENUM('least_loaded','round_robin') NOT NULL DEFAULT 'least_loaded',
  target_region_id BIGINT UNSIGNED NULL,
  target_branch_id BIGINT UNSIGNED NULL,
  max_open_leads INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0 means no configured cap',
  enabled TINYINT(1) NOT NULL DEFAULT 0,
  last_assigned_employee_id BIGINT UNSIGNED NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_lead_allocation_scope (scope_type,scope_id),
  CONSTRAINT fk_lead_allocation_region FOREIGN KEY (target_region_id) REFERENCES organization_regions(id) ON DELETE SET NULL,
  CONSTRAINT fk_lead_allocation_branch FOREIGN KEY (target_branch_id) REFERENCES organization_branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_lead_allocation_last_employee FOREIGN KEY (last_assigned_employee_id) REFERENCES employees(id) ON DELETE SET NULL,
  CONSTRAINT fk_lead_allocation_created_by FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_followups (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  application_id BIGINT UNSIGNED NOT NULL,
  employee_id BIGINT UNSIGNED NOT NULL,
  due_at DATETIME NOT NULL,
  note VARCHAR(1000) NOT NULL,
  status ENUM('Pending','Completed','Cancelled') NOT NULL DEFAULT 'Pending',
  reminder_sent_at DATETIME NULL,
  created_by BIGINT UNSIGNED NULL,
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_lead_followup_due (status,due_at,reminder_sent_at),
  KEY idx_lead_followup_employee (employee_id,status,due_at),
  CONSTRAINT fk_lead_followup_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_lead_followup_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_lead_followup_created_by FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_management_alerts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  application_id BIGINT UNSIGNED NULL,
  alert_type ENUM('sla_breach','stale_lead','unassigned_lead','duplicate_lead','followup_overdue') NOT NULL,
  severity ENUM('info','warning','critical') NOT NULL DEFAULT 'warning',
  title VARCHAR(180) NOT NULL,
  message VARCHAR(1000) NOT NULL,
  dedupe_key VARCHAR(190) NOT NULL,
  assigned_employee_id BIGINT UNSIGNED NULL,
  status ENUM('Open','Acknowledged','Resolved') NOT NULL DEFAULT 'Open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  acknowledged_at DATETIME NULL,
  resolved_at DATETIME NULL,
  UNIQUE KEY uq_lead_alert_dedupe (dedupe_key),
  KEY idx_lead_alert_status_date (status,created_at),
  KEY idx_lead_alert_employee (assigned_employee_id,status),
  CONSTRAINT fk_lead_alert_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_lead_alert_employee FOREIGN KEY (assigned_employee_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_report_subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  frequency ENUM('weekly','monthly') NOT NULL DEFAULT 'weekly',
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  last_sent_at DATETIME NULL,
  next_run_at DATETIME NULL,
  last_error VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_lead_report_employee (employee_id),
  KEY idx_lead_report_due (enabled,next_run_at),
  CONSTRAINT fk_lead_report_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default stage SLAs. INSERT IGNORE preserves management-customised policies.
INSERT IGNORE INTO lead_sla_policies (status_name,target_hours,escalation_hours,is_active) VALUES
 ('Submitted',4,2,1),
 ('Assigned',8,4,1),
 ('Under Review',24,8,1),
 ('In Progress',24,8,1),
 ('Documents Required',48,12,1),
 ('Awaiting Customer',72,24,1),
 ('Verification',24,8,1),
 ('On Hold',72,24,1),
 ('Processing',48,12,1),
 ('Forwarded to Lender',72,24,1),
 ('With Bank',120,24,1),
 ('Approved',72,24,1),
 ('Agreement Pending',48,12,1),
 ('Disbursal in Progress',48,12,1);

-- Initialise the stage clock for existing records only when missing. The first
-- due date uses the default policy for the application's current status.
UPDATE applications a
LEFT JOIN lead_sla_policies p ON p.status_name=a.status
SET a.stage_entered_at=COALESCE(a.stage_entered_at,a.updated_at,a.submitted_at),
    a.sla_due_at=COALESCE(a.sla_due_at,DATE_ADD(COALESCE(a.updated_at,a.submitted_at),INTERVAL COALESCE(p.target_hours,24) HOUR))
WHERE a.stage_entered_at IS NULL OR a.sla_due_at IS NULL;

-- Verification
SHOW COLUMNS FROM applications LIKE 'lead_source';
SHOW TABLES LIKE 'lead_sla_policies';
SHOW TABLES LIKE 'lead_allocation_rules';
SHOW TABLES LIKE 'lead_followups';
SHOW TABLES LIKE 'lead_management_alerts';
SHOW TABLES LIKE 'lead_report_subscriptions';
SELECT status_name,target_hours,escalation_hours,is_active FROM lead_sla_policies ORDER BY id;


-- ============================================================
-- Management follow-up lifecycle
-- Source migration: migration-lead-management-followups.sql
-- ============================================================
-- Dedicated lifecycle tracker for internal management-to-employee follow-ups.
-- Separate from lead_followups, which remains the customer reminder scheduler.
CREATE TABLE IF NOT EXISTS lead_management_followups (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  application_id BIGINT UNSIGNED NOT NULL,
  employee_id BIGINT UNSIGNED NOT NULL,
  created_by BIGINT UNSIGNED NULL,
  message VARCHAR(1500) NOT NULL,
  status ENUM('Open','Acknowledged','In Progress','Response Submitted','Resolved') NOT NULL DEFAULT 'Open',
  response_text VARCHAR(2000) NULL,
  resolution_note VARCHAR(2000) NULL,
  response_due_at DATETIME NULL,
  acknowledged_at DATETIME NULL,
  responded_at DATETIME NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_lmf_status_created (status,created_at),
  KEY idx_lmf_employee_status (employee_id,status,created_at),
  KEY idx_lmf_application (application_id,created_at),
  CONSTRAINT fk_lmf_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_lmf_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_lmf_creator FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- Additional lead report recipients
-- Source migration: migration-lead-report-recipients.sql
-- ============================================================
-- Adds optional additional recipients for scheduled lead management reports.
-- Safe to run more than once on MySQL 8.x / compatible MariaDB versions.
SET @sfs_report_recipients_column_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'lead_report_subscriptions'
    AND COLUMN_NAME = 'recipient_emails'
);
SET @sfs_report_recipients_ddl := IF(
  @sfs_report_recipients_column_exists = 0,
  'ALTER TABLE lead_report_subscriptions ADD COLUMN recipient_emails TEXT NULL AFTER enabled',
  'SELECT 1'
);
PREPARE sfs_report_recipients_stmt FROM @sfs_report_recipients_ddl;
EXECUTE sfs_report_recipients_stmt;
DEALLOCATE PREPARE sfs_report_recipients_stmt;

SHOW COLUMNS FROM lead_report_subscriptions LIKE 'recipient_emails';


-- ============================================================
-- Employee, branch and region performance targets
-- Source migration: migration-business-performance-targets.sql
-- ============================================================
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


-- Lead attribution snapshots used by management reporting.
ALTER TABLE applications
  ADD COLUMN assigned_branch_id_snapshot BIGINT UNSIGNED NULL,
  ADD COLUMN assigned_region_id_snapshot BIGINT UNSIGNED NULL,
  ADD KEY idx_app_branch_snapshot_date (assigned_branch_id_snapshot, submitted_at),
  ADD KEY idx_app_region_snapshot_date (assigned_region_id_snapshot, submitted_at);

-- Report recipients are optional; report owner remains the default recipient.
SET @sfs_has_recipient_emails := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='lead_report_subscriptions'
    AND COLUMN_NAME='recipient_emails'
);
SET @sfs_ddl := IF(@sfs_has_recipient_emails=0,
  'ALTER TABLE lead_report_subscriptions ADD COLUMN recipient_emails TEXT NULL AFTER enabled',
  'SELECT 1');
PREPARE sfs_stmt FROM @sfs_ddl;
EXECUTE sfs_stmt;
DEALLOCATE PREPARE sfs_stmt;

-- Post-install inventory: expected application-owned tables.
SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME IN (
    'customers','employees','auth_sessions','applications','application_history',
    'document_requests','documents','queries','query_messages','chat_sessions',
    'chat_messages','notifications','audit_logs','website_submissions',
    'organization_regions','organization_branches','organization_audit_log',
    'employee_onboarding_approvals','employee_promotion_requests',
    'career_job_postings','career_candidates','career_applications',
    'career_candidate_documents','career_preoffer_requirements','career_preoffer_documents','career_offer_approvals','lead_sla_policies','lead_allocation_rules',
    'lead_followups','lead_management_alerts','lead_management_followups',
    'lead_report_subscriptions','lead_management_report_schedules',
    'lead_management_report_runs','performance_targets','account_reference_details'
  )
ORDER BY TABLE_NAME;
