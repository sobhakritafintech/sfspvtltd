-- Run once on an existing Sobhakrita database after taking a backup.
ALTER TABLE employees
  ADD COLUMN team_name VARCHAR(100) NOT NULL DEFAULT 'Operations',
  ADD COLUMN job_title VARCHAR(100) NOT NULL DEFAULT 'Employee',
  ADD COLUMN manager_id BIGINT UNSIGNED NULL,
  ADD KEY idx_employee_team (team_name,is_active),
  ADD KEY idx_employee_manager (manager_id);
ALTER TABLE employees ADD CONSTRAINT fk_employee_manager FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS leave_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  manager_id BIGINT UNSIGNED NOT NULL,
  leave_type VARCHAR(40) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason VARCHAR(2000) NOT NULL,
  status ENUM('Pending','Approved','Rejected','Cancelled') NOT NULL DEFAULT 'Pending',
  remarks VARCHAR(2000) NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_leave_manager FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_leave_reviewer FOREIGN KEY (reviewed_by) REFERENCES employees(id) ON DELETE SET NULL,
  KEY idx_leave_employee (employee_id,created_at),
  KEY idx_leave_manager_status (manager_id,status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employee_notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT UNSIGNED NOT NULL,
  application_id BIGINT UNSIGNED NULL,
  query_id BIGINT UNSIGNED NULL,
  event_key VARCHAR(100) NOT NULL,
  detail VARCHAR(1000) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_employee_notification_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_employee_notification_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
  CONSTRAINT fk_employee_notification_query FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE SET NULL,
  KEY idx_employee_notification_unread (employee_id,is_read,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Initial lender directory based on the partner marks shown in index.html.
INSERT IGNORE INTO lenders(name) VALUES
 ('State Bank of India'),('IndiaFirst Life Insurance'),('Avanse'),('Yes Bank'),
 ('Piramal Finance'),('Punjab National Bank'),('Equitas'),('Kotak Mahindra'),
 ('Aditya Birla Capital'),('IDFC FIRST Bank'),('Canara Bank'),('Chola Finance'),
 ('L&T Finance'),('Hero FinCorp');
