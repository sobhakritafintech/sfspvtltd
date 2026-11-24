-- Sobhakrita Fintech Solutions: fresh-install schema (MySQL 8 / compatible MariaDB)
-- DESTRUCTIVE: drops only tables owned by this application. Export a backup first.
-- Does NOT drop the database or unrelated tables.
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS notification_delivery_events, notification_outbox, notification_preferences, password_reset_otps, auth_sessions, chat_messages, chat_sessions, query_messages, queries, employee_payouts, leave_requests, employee_notifications, employee_exit_requests, application_assignment_history, documents, document_requests,
  application_history, notifications, audit_logs, applications, lenders, website_submissions, customers, employees;
SET FOREIGN_KEY_CHECKS=1;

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
