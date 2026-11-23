-- Sobhakrita My Time: permit employees to cancel unapproved leave requests.
-- Run once against the existing local `sobhakrita` database in MySQL Workbench.
-- This changes only the status enum; it does not delete or rewrite leave requests.
USE sobhakrita;
ALTER TABLE leave_requests MODIFY COLUMN status ENUM('Pending','Approved','Rejected','Cancelled') NOT NULL DEFAULT 'Pending';
