-- Sobhakrita Fintech Solutions: consolidated GoDaddy MySQL installation.
-- Source: user-supplied sobhakrita-attendance-updated.sql (60 base tables + 4 attendance tables).
-- TARGET: MySQL 8.0.16+ with InnoDB (GoDaddy MySQL 8.x recommended).
-- DESTRUCTIVE FRESH INSTALL: this script drops and recreates all 64 application tables.
-- Import ONLY into a new/empty dedicated database, or after a verified full backup.
-- It does not CREATE DATABASE, CREATE USER, GRANT privileges, or configure GoDaddy hosting.
-- It preserves the supplied seed rows exactly; only Shalini is present in employees.
-- The app stores uploaded documents in encrypted MySQL BLOBs (no Google Cloud/private upload directory).

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- Remove attendance tables first as they may exist from a previous import.
DROP TABLE IF EXISTS `attendance_policies`;
DROP TABLE IF EXISTS `attendance_correction_requests`;
DROP TABLE IF EXISTS `attendance_events`;
DROP TABLE IF EXISTS `attendance_records`;

-- Table: account_reference_details
DROP TABLE IF EXISTS `account_reference_details`;
CREATE TABLE `account_reference_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `account_type` enum('customer','employee') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `account_id` bigint unsigned NOT NULL,
  `encrypted_details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_account_reference_owner` (`account_type`,`account_id`),
  KEY `idx_account_reference_updated` (`updated_at`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: application_assignment_history
DROP TABLE IF EXISTS `application_assignment_history`;
CREATE TABLE `application_assignment_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `previous_employee_id` bigint unsigned DEFAULT NULL,
  `new_employee_id` bigint unsigned DEFAULT NULL,
  `changed_by` bigint unsigned DEFAULT NULL,
  `changed_by_type` enum('employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `reason` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment_app_date` (`application_id`,`created_at`),
  KEY `idx_assignment_previous` (`previous_employee_id`,`created_at`),
  KEY `idx_assignment_new` (`new_employee_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: application_history
DROP TABLE IF EXISTS `application_history`;
CREATE TABLE `application_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `actor_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see actor_user_type',
  `actor_user_type` enum('customer','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `event_type` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_value` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `new_value` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `visibility` enum('customer','internal') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'customer',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_hist_app_date` (`application_id`,`created_at`),
  KEY `idx_hist_actor` (`actor_user_type`,`actor_user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: applications
DROP TABLE IF EXISTS `applications`;
CREATE TABLE `applications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_number` varchar(24) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `assigned_employee_id` bigint unsigned DEFAULT NULL,
  `assigned_branch_id_snapshot` bigint unsigned DEFAULT NULL,
  `assigned_region_id_snapshot` bigint unsigned DEFAULT NULL,
  `lender_id` bigint unsigned DEFAULT NULL,
  `application_type` enum('loan','insurance') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_name` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload_json` json NOT NULL,
  `encrypted_payload` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT 'AES-256-GCM encrypted applicant KYC and address details',
  `status` enum('Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Agreement Pending','Disbursal in Progress','Disbursed','Rejected','Withdrawn','Closed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Submitted',
  `priority` enum('Low','Normal','High','Urgent') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Normal',
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  `lead_source` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Unknown',
  `lead_source_detail` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lost_reason` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lost_reason_note` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stage_entered_at` datetime DEFAULT NULL,
  `sla_due_at` datetime DEFAULT NULL,
  `sla_breached_at` datetime DEFAULT NULL,
  `last_customer_contact_at` datetime DEFAULT NULL,
  `next_followup_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_application_ref` (`reference_number`),
  KEY `idx_app_customer` (`customer_id`,`submitted_at`),
  KEY `idx_app_assignee` (`assigned_employee_id`,`status`),
  KEY `idx_app_status_date` (`status`,`submitted_at`),
  KEY `idx_app_phone` (`phone`),
  KEY `idx_app_lender` (`lender_id`),
  KEY `idx_app_branch_snapshot_date` (`assigned_branch_id_snapshot`,`submitted_at`),
  KEY `idx_app_region_snapshot_date` (`assigned_region_id_snapshot`,`submitted_at`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: audit_logs
DROP TABLE IF EXISTS `audit_logs`;
CREATE TABLE `audit_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `actor_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; actor_user_type identifies account type',
  `actor_user_type` enum('customer','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `action` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_type` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` bigint unsigned DEFAULT NULL,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `details_json` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_entity` (`entity_type`,`entity_id`,`created_at`),
  KEY `idx_audit_actor_date` (`actor_user_type`,`actor_user_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=325 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `audit_logs` (`id`, `actor_user_id`, `actor_user_type`, `action`, `entity_type`, `entity_id`, `ip_address`, `details_json`, `created_at`) VALUES
(321, 1, 'admin', 'account.login', 'admin', 1, NULL, '{}', '2026-11-29 09:47:43'),
(322, 1, 'admin', 'account.logout', 'admin', 1, NULL, '{}', '2026-11-29 09:47:54'),
(323, 1, 'admin', 'account.login', 'admin', 1, NULL, '{}', '2026-11-30 06:51:16'),
(324, 1, 'admin', 'account.logout', 'admin', 1, NULL, '{}', '2026-11-30 06:57:03');

-- Table: auth_sessions
DROP TABLE IF EXISTS `auth_sessions`;
CREATE TABLE `auth_sessions` (
  `token_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`token_hash`),
  KEY `idx_auth_sessions_user` (`user_type`,`user_id`),
  KEY `idx_auth_sessions_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_application_history
DROP TABLE IF EXISTS `career_application_history`;
CREATE TABLE `career_application_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `from_stage` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `to_stage` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `action_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_employee_id` bigint unsigned DEFAULT NULL,
  `actor_label` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Candidate',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_career_history_app` (`application_id`,`created_at`),
  KEY `fk_career_history_actor` (`actor_employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_applications
DROP TABLE IF EXISTS `career_applications`;
CREATE TABLE `career_applications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_number` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `job_id` bigint unsigned NOT NULL,
  `candidate_id` bigint unsigned NOT NULL,
  `stage` enum('Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Received',
  `status` enum('Open','Closed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `resume_path` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resume_original_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resume_mime_type` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resume_size_bytes` int unsigned DEFAULT NULL,
  `cover_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `rejection_reason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `source` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Careers Website',
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `application_number` (`application_number`),
  KEY `idx_career_application_job_stage` (`job_id`,`stage`,`status`,`submitted_at`),
  KEY `idx_career_application_candidate` (`candidate_id`,`submitted_at`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_candidate_documents
DROP TABLE IF EXISTS `career_candidate_documents`;
CREATE TABLE `career_candidate_documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `document_type` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'application/pdf',
  `size_bytes` int unsigned NOT NULL,
  `issued_by` bigint unsigned NOT NULL,
  `effective_date` date DEFAULT NULL,
  `reference_number` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `idx_candidate_documents_application` (`application_id`,`created_at`),
  KEY `fk_candidate_documents_issuer` (`issued_by`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_candidate_workflow
DROP TABLE IF EXISTS `career_candidate_workflow`;
CREATE TABLE `career_candidate_workflow` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `submission_id` bigint unsigned NOT NULL,
  `stage` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Applied',
  `interview_at` datetime DEFAULT NULL,
  `assigned_interviewer` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_career_candidate_submission` (`submission_id`),
  KEY `idx_career_candidate_stage` (`stage`,`updated_at`),
  KEY `fk_career_candidate_updater` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_candidates
DROP TABLE IF EXISTS `career_candidates`;
CREATE TABLE `career_candidates` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `candidate_code` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `current_location` varchar(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `experience` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `aadhaar_match_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mobile_match_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `identity_verified` tinyint(1) NOT NULL DEFAULT '0',
  `consent_at` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `candidate_code` (`candidate_code`),
  UNIQUE KEY `uq_candidate_aadhaar_hash` (`aadhaar_match_hash`),
  UNIQUE KEY `uq_candidate_mobile_hash` (`mobile_match_hash`),
  KEY `idx_candidate_name` (`full_name`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_interview_panel_members
DROP TABLE IF EXISTS `career_interview_panel_members`;
CREATE TABLE `career_interview_panel_members` (
  `interview_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`interview_id`,`employee_id`),
  KEY `idx_career_interview_panel_employee` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_interviews
DROP TABLE IF EXISTS `career_interviews`;
CREATE TABLE `career_interviews` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `round_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `scheduled_at` datetime DEFAULT NULL,
  `interviewer_employee_id` bigint unsigned DEFAULT NULL,
  `status` enum('Scheduled','Completed','Cancelled','No Show') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Scheduled',
  `feedback` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `rating` tinyint unsigned DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_career_interview_app` (`application_id`,`scheduled_at`),
  KEY `fk_career_interview_interviewer` (`interviewer_employee_id`),
  KEY `fk_career_interview_creator` (`created_by`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_job_postings
DROP TABLE IF EXISTS `career_job_postings`;
CREATE TABLE `career_job_postings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `job_code` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location` varchar(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employment_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Full-time',
  `experience_min` decimal(4,1) DEFAULT NULL,
  `experience_max` decimal(4,1) DEFAULT NULL,
  `openings` int unsigned NOT NULL DEFAULT '1',
  `description` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `qualifications` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `salary_range` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hiring_manager_id` bigint unsigned DEFAULT NULL,
  `status` enum('Draft','Pending Approval','Published','Paused','Closed','Archived') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Draft',
  `publish_at` datetime DEFAULT NULL,
  `close_at` datetime DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `job_code` (`job_code`),
  KEY `idx_career_job_status_dates` (`status`,`publish_at`,`close_at`),
  KEY `fk_career_job_creator` (`created_by`),
  KEY `fk_career_job_updater` (`updated_by`),
  KEY `fk_career_job_manager` (`hiring_manager_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_offer_approvals
DROP TABLE IF EXISTS `career_offer_approvals`;
CREATE TABLE `career_offer_approvals` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `annual_ctc` decimal(14,2) NOT NULL,
  `monthly_ctc` decimal(14,2) NOT NULL,
  `fixed_pay` decimal(14,2) NOT NULL DEFAULT '0.00',
  `variable_pay` decimal(14,2) NOT NULL DEFAULT '0.00',
  `notes` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `status` enum('Pending MD Approval','Approved','Rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending MD Approval',
  `submitted_by` bigint unsigned NOT NULL,
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_offer_approval_app` (`application_id`,`status`),
  KEY `idx_offer_approval_status` (`status`,`submitted_at`),
  KEY `fk_offer_approval_submitter` (`submitted_by`),
  KEY `fk_offer_approval_reviewer` (`reviewed_by`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_openings
DROP TABLE IF EXISTS `career_openings`;
CREATE TABLE `career_openings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chittoor, Andhra Pradesh',
  `employment_type` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Full-time',
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `qualifications` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `closing_date` date DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '1',
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_career_openings_published` (`is_published`,`closing_date`),
  KEY `fk_career_opening_creator` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_preoffer_documents
DROP TABLE IF EXISTS `career_preoffer_documents`;
CREATE TABLE `career_preoffer_documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `requirement_id` bigint unsigned DEFAULT NULL,
  `document_title` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` int unsigned NOT NULL,
  `uploaded_by` bigint unsigned NOT NULL,
  `upload_source` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'HR Uploaded - Received via Email',
  `verification_status` enum('Pending','Verified','Rejected','Needs Clarification') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `verification_note` varchar(1500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verified_by` bigint unsigned DEFAULT NULL,
  `verified_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `idx_preoffer_doc_app` (`application_id`,`created_at`),
  KEY `idx_preoffer_doc_requirement` (`requirement_id`),
  KEY `fk_preoffer_doc_uploader` (`uploaded_by`),
  KEY `fk_preoffer_doc_verifier` (`verified_by`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: career_preoffer_requirements
DROP TABLE IF EXISTS `career_preoffer_requirements`;
CREATE TABLE `career_preoffer_requirements` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `document_title` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_mandatory` tinyint(1) NOT NULL DEFAULT '1',
  `created_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_preoffer_req_app` (`application_id`),
  KEY `fk_preoffer_req_creator` (`created_by`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: chat_messages
DROP TABLE IF EXISTS `chat_messages`;
CREATE TABLE `chat_messages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `session_id` bigint unsigned NOT NULL,
  `sender_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; sender_type identifies account type',
  `sender_type` enum('customer','sobhi','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `message_text` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_chatmsg_session_date` (`session_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=53 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: chat_sessions
DROP TABLE IF EXISTS `chat_sessions`;
CREATE TABLE `chat_sessions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` bigint unsigned NOT NULL,
  `query_id` bigint unsigned DEFAULT NULL,
  `status` enum('Open','Closed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `close_consented_at` datetime DEFAULT NULL,
  `started_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_chat_query` (`query_id`),
  KEY `idx_chat_customer_status` (`customer_id`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: customers
DROP TABLE IF EXISTS `customers`;
CREATE TABLE `customers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `email_verified_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at` datetime DEFAULT NULL,
  `phone_verified_at` datetime DEFAULT NULL,
  `google_sub` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_customers_phone` (`phone`),
  UNIQUE KEY `uq_customers_email` (`email`),
  UNIQUE KEY `uq_customers_google_sub` (`google_sub`),
  KEY `idx_customers_active` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: document_blob_contents
DROP TABLE IF EXISTS `document_blob_contents`;
CREATE TABLE `document_blob_contents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `document_table` enum('documents','employee_hr_documents','career_candidate_documents','career_preoffer_documents','career_applications','customer_profile_photos','employee_profile_photos','admin_profile_photos') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `document_id` bigint unsigned NOT NULL,
  `content` mediumblob NOT NULL,
  `sha256_hex` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `encryption_version` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'app-aes-256-gcm-v1',
  `mime_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_document_blob_owner` (`document_table`,`document_id`),
  KEY `idx_document_blob_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: document_requests
DROP TABLE IF EXISTS `document_requests`;
CREATE TABLE `document_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `requested_by` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see requested_by_type',
  `requested_by_type` enum('customer','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `document_name` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `instructions` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `due_at` datetime DEFAULT NULL,
  `status` enum('Requested','Uploaded','Accepted','Rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Requested',
  `reviewed_by` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see reviewed_by_type',
  `reviewed_by_type` enum('customer','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `review_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_docreq_app_status` (`application_id`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: documents
DROP TABLE IF EXISTS `documents`;
CREATE TABLE `documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `request_id` bigint unsigned DEFAULT NULL,
  `customer_id` bigint unsigned DEFAULT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `category` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uploaded_by` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see uploaded_by_type',
  `uploaded_by_type` enum('customer','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'customer',
  `original_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `storage_path` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mime_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` bigint unsigned NOT NULL,
  `review_status` enum('Pending','Accepted','Rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_documents_request` (`request_id`,`created_at`),
  KEY `idx_documents_application_id` (`application_id`),
  KEY `idx_documents_customer_id` (`customer_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_code_sequences
DROP TABLE IF EXISTS `employee_code_sequences`;
CREATE TABLE `employee_code_sequences` (
  `branch_number` int unsigned NOT NULL,
  `last_employee_number` int unsigned NOT NULL DEFAULT '0',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`branch_number`),
  CONSTRAINT `chk_employee_code_sequence_range` CHECK (((`branch_number` <= 999) and (`last_employee_number` <= 999)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_compensation_history
DROP TABLE IF EXISTS `employee_compensation_history`;
CREATE TABLE `employee_compensation_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `annual_ctc` decimal(14,2) NOT NULL,
  `monthly_ctc` decimal(14,2) NOT NULL,
  `effective_from` date NOT NULL,
  `change_reason` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_comp_history_creator` (`created_by`),
  KEY `idx_employee_compensation_latest` (`employee_id`,`effective_from`,`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_document_requests
DROP TABLE IF EXISTS `employee_document_requests`;
CREATE TABLE `employee_document_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `document_type` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Pending','In Progress','Fulfilled','Rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `requested_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `fulfilled_document_id` bigint unsigned DEFAULT NULL,
  `fulfilled_by` bigint unsigned DEFAULT NULL,
  `fulfilled_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_document_request_document` (`fulfilled_document_id`),
  KEY `fk_employee_document_request_fulfiller` (`fulfilled_by`),
  KEY `idx_employee_document_request_status` (`status`,`requested_at`),
  KEY `idx_employee_document_request_owner` (`employee_id`,`requested_at`),
  KEY `idx_employee_document_request_type_status` (`employee_id`,`document_type`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_exit_requests
DROP TABLE IF EXISTS `employee_exit_requests`;
CREATE TABLE `employee_exit_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `manager_id` bigint unsigned NOT NULL,
  `reason` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `requested_last_working_day` date NOT NULL,
  `approved_last_working_day` date DEFAULT NULL,
  `status` enum('Pending','Approved','Rejected','Cancellation Pending','Cancelled','Completed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `manager_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `cancellation_reason` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cancellation_requested_at` datetime DEFAULT NULL,
  `cancellation_reviewed_by` bigint unsigned DEFAULT NULL,
  `cancellation_reviewed_at` datetime DEFAULT NULL,
  `offboarded_at` datetime DEFAULT NULL,
  `credentials_cleaned_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_exit_reviewer` (`reviewed_by`),
  KEY `fk_exit_cancel_reviewer` (`cancellation_reviewed_by`),
  KEY `idx_exit_employee_status` (`employee_id`,`status`),
  KEY `idx_exit_manager_status` (`manager_id`,`status`),
  KEY `idx_exit_due` (`status`,`approved_last_working_day`,`offboarded_at`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_hr_documents
DROP TABLE IF EXISTS `employee_hr_documents`;
CREATE TABLE `employee_hr_documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `category` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` bigint unsigned NOT NULL,
  `uploaded_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_hr_doc_uploader` (`uploaded_by`),
  KEY `idx_employee_hr_doc_owner` (`employee_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_notifications
DROP TABLE IF EXISTS `employee_notifications`;
CREATE TABLE `employee_notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `query_id` bigint unsigned DEFAULT NULL,
  `event_key` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `detail` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_employee_created` (`employee_id`,`created_at`),
  KEY `idx_notifications_application` (`application_id`),
  KEY `idx_notifications_query` (`query_id`)
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_onboarding_approvals
DROP TABLE IF EXISTS `employee_onboarding_approvals`;
CREATE TABLE `employee_onboarding_approvals` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `created_by` bigint unsigned NOT NULL,
  `status` enum('Pending MD Approval','Approved','Rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending MD Approval',
  `reason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `proposed_annual_ctc` decimal(14,2) DEFAULT NULL,
  `proposed_monthly_ctc` decimal(14,2) DEFAULT NULL,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `appointment_letter_sent_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employee_onboarding_employee` (`employee_id`),
  KEY `idx_employee_onboarding_status_created` (`status`,`created_at`),
  KEY `idx_employee_onboarding_creator` (`created_by`,`created_at`),
  KEY `fk_employee_onboarding_reviewer` (`reviewed_by`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_payouts
DROP TABLE IF EXISTS `employee_payouts`;
CREATE TABLE `employee_payouts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `period_label` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `period_start` date DEFAULT NULL,
  `payment_date` date DEFAULT NULL,
  `gross_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `deductions` decimal(12,2) NOT NULL DEFAULT '0.00',
  `net_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `status` enum('Pending','Paid','On Hold') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `reference` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employee_payout_period` (`employee_id`,`period_label`),
  KEY `idx_payouts_employee_date` (`employee_id`,`payment_date`),
  KEY `idx_payouts_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employee_promotion_requests
DROP TABLE IF EXISTS `employee_promotion_requests`;
CREATE TABLE `employee_promotion_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `requested_by` bigint unsigned NOT NULL,
  `branch_id` bigint unsigned DEFAULT NULL,
  `region_id` bigint unsigned DEFAULT NULL,
  `current_designation` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `proposed_designation` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `proposed_annual_ctc` decimal(14,2) DEFAULT NULL,
  `reason` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Pending Regional Review','Pending HR Approval','Pending MD Approval','Approved','Rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending Regional Review',
  `regional_manager_id` bigint unsigned DEFAULT NULL,
  `regional_reviewed_by` bigint unsigned DEFAULT NULL,
  `regional_reviewed_at` datetime DEFAULT NULL,
  `regional_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hr_reviewed_by` bigint unsigned DEFAULT NULL,
  `hr_reviewed_at` datetime DEFAULT NULL,
  `hr_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `md_reviewed_by` bigint unsigned DEFAULT NULL,
  `md_reviewed_at` datetime DEFAULT NULL,
  `md_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `effective_date` date DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_promotion_status_region` (`status`,`region_id`,`created_at`),
  KEY `idx_promotion_employee` (`employee_id`,`created_at`),
  KEY `fk_promotion_requester` (`requested_by`),
  KEY `fk_promotion_branch` (`branch_id`),
  KEY `fk_promotion_region` (`region_id`),
  KEY `fk_promotion_regional_manager` (`regional_manager_id`),
  KEY `fk_promotion_regional_reviewer` (`regional_reviewed_by`),
  KEY `fk_promotion_md_reviewer` (`md_reviewed_by`),
  KEY `idx_promotion_hr_review` (`status`,`hr_reviewed_at`),
  KEY `fk_promotion_hr_reviewer` (`hr_reviewed_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: employees
DROP TABLE IF EXISTS `employees`;
CREATE TABLE `employees` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `first_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('employee','admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'employee',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `must_change_password` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at` datetime DEFAULT NULL,
  `team_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Operations',
  `job_title` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Employee',
  `manager_id` bigint unsigned DEFAULT NULL,
  `employee_code` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employment_type` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Full-time',
  `date_of_joining` date DEFAULT NULL,
  `esic_number` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uan_number` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `biography` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `date_of_birth` date DEFAULT NULL,
  `gender` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_line1` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_line2` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `district` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mandal` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `state` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `postal_code` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_contact_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_contact_relationship` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_contact_phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email_verified_at` datetime DEFAULT NULL,
  `phone_verified_at` datetime DEFAULT NULL,
  `designation` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Employee',
  `region_id` bigint unsigned DEFAULT NULL,
  `branch_id` bigint unsigned DEFAULT NULL,
  `employment_status` enum('Pending','Active','On Leave','Notice Period','Exited') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Active',
  `role_effective_from` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employees_email` (`email`),
  UNIQUE KEY `uq_employees_phone` (`phone`),
  UNIQUE KEY `uq_employees_employee_code` (`employee_code`),
  KEY `idx_employees_role_active` (`role`,`is_active`),
  KEY `idx_employee_team` (`team_name`,`is_active`),
  KEY `idx_employee_manager` (`manager_id`),
  KEY `idx_employee_designation_active` (`designation`,`is_active`),
  KEY `idx_employee_region_branch` (`region_id`,`branch_id`,`is_active`),
  KEY `fk_employee_org_branch` (`branch_id`)
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `employees` (`id`, `full_name`, `first_name`, `last_name`, `email`, `phone`, `password_hash`, `role`, `is_active`, `must_change_password`, `created_at`, `updated_at`, `last_login_at`, `team_name`, `job_title`, `manager_id`, `employee_code`, `employment_type`, `date_of_joining`, `esic_number`, `uan_number`, `biography`, `date_of_birth`, `gender`, `address_line1`, `address_line2`, `city`, `district`, `mandal`, `state`, `postal_code`, `emergency_contact_name`, `emergency_contact_relationship`, `emergency_contact_phone`, `email_verified_at`, `phone_verified_at`, `designation`, `region_id`, `branch_id`, `employment_status`, `role_effective_from`) VALUES
(1, 'Shalini Peddineni', 'Shalini', 'Peddineni', 'shalini.peddineni@gmail.com', '8886633119', 'scrypt$249466c4693966a0936afa15abf1683c$d019ebd5dd850375de80c30b49a300a3de350cc25835f6895d4051d3e9d7d1946e9457d744dea137117d23ecc99a1a38d4c65d98862fc35abc721f66edcec6a9', 'admin', 1, 0, '2026-11-24 18:50:51', '2026-11-30 06:51:16', '2026-11-30 06:51:16', 'Leadership', 'Managing Director', NULL, 'SFS000001', 'Full-time', '2026-11-24 00:00:00', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Managing Director', NULL, NULL, 'Active', NULL);

-- Table: holidays
DROP TABLE IF EXISTS `holidays`;
CREATE TABLE `holidays` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `holiday_date` date NOT NULL,
  `holiday_name` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_holidays_date` (`holiday_date`),
  KEY `idx_holidays_date` (`holiday_date`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_allocation_rules
DROP TABLE IF EXISTS `lead_allocation_rules`;
CREATE TABLE `lead_allocation_rules` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scope_type` enum('global','region','branch') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'global',
  `scope_id` bigint unsigned NOT NULL DEFAULT '0',
  `strategy` enum('least_loaded','round_robin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'least_loaded',
  `target_region_id` bigint unsigned DEFAULT NULL,
  `target_branch_id` bigint unsigned DEFAULT NULL,
  `max_open_leads` int unsigned NOT NULL DEFAULT '0' COMMENT '0 means no configured cap',
  `enabled` tinyint(1) NOT NULL DEFAULT '0',
  `last_assigned_employee_id` bigint unsigned DEFAULT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_allocation_scope` (`scope_type`,`scope_id`),
  KEY `fk_lead_allocation_region` (`target_region_id`),
  KEY `fk_lead_allocation_branch` (`target_branch_id`),
  KEY `fk_lead_allocation_last_employee` (`last_assigned_employee_id`),
  KEY `fk_lead_allocation_created_by` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_followups
DROP TABLE IF EXISTS `lead_followups`;
CREATE TABLE `lead_followups` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `due_at` datetime NOT NULL,
  `note` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Pending','Completed','Cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `reminder_sent_at` datetime DEFAULT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lead_followup_due` (`status`,`due_at`,`reminder_sent_at`),
  KEY `idx_lead_followup_employee` (`employee_id`,`status`,`due_at`),
  KEY `fk_lead_followup_application` (`application_id`),
  KEY `fk_lead_followup_created_by` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_management_alerts
DROP TABLE IF EXISTS `lead_management_alerts`;
CREATE TABLE `lead_management_alerts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned DEFAULT NULL,
  `alert_type` enum('sla_breach','stale_lead','unassigned_lead','duplicate_lead','followup_overdue') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `severity` enum('info','warning','critical') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'warning',
  `title` varchar(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `dedupe_key` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `assigned_employee_id` bigint unsigned DEFAULT NULL,
  `status` enum('Open','Acknowledged','Resolved') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `acknowledged_at` datetime DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_alert_dedupe` (`dedupe_key`),
  KEY `idx_lead_alert_status_date` (`status`,`created_at`),
  KEY `idx_lead_alert_employee` (`assigned_employee_id`,`status`),
  KEY `fk_lead_alert_application` (`application_id`)
) ENGINE=InnoDB AUTO_INCREMENT=185 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_management_followups
DROP TABLE IF EXISTS `lead_management_followups`;
CREATE TABLE `lead_management_followups` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `message` varchar(1500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Open','Acknowledged','In Progress','Response Submitted','Resolved') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `response_text` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resolution_note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `response_due_at` datetime DEFAULT NULL,
  `acknowledged_at` datetime DEFAULT NULL,
  `responded_at` datetime DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lmf_status_created` (`status`,`created_at`),
  KEY `idx_lmf_employee_status` (`employee_id`,`status`,`created_at`),
  KEY `idx_lmf_application` (`application_id`,`created_at`),
  KEY `fk_lmf_creator` (`created_by`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_management_report_runs
DROP TABLE IF EXISTS `lead_management_report_runs`;
CREATE TABLE `lead_management_report_runs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `schedule_id` bigint unsigned DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `schedule_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `frequency` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `report_types` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `format` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient_emails` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `status` enum('Processing','Sent','Retrying','Failed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Processing',
  `attempt_number` tinyint unsigned NOT NULL DEFAULT '1',
  `recipient_count` smallint unsigned NOT NULL DEFAULT '0',
  `row_count` int unsigned NOT NULL DEFAULT '0',
  `started_at` datetime NOT NULL,
  `completed_at` datetime DEFAULT NULL,
  `error_message` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sfs_report_runs_schedule_date` (`schedule_id`,`started_at`),
  KEY `idx_sfs_report_runs_status_date` (`status`,`started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_management_report_schedules
DROP TABLE IF EXISTS `lead_management_report_schedules`;
CREATE TABLE `lead_management_report_schedules` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `created_by` bigint unsigned NOT NULL,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `report_types` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `frequency` enum('daily','weekly','monthly') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'weekly',
  `run_time` time NOT NULL DEFAULT '09:00:00',
  `day_of_week` tinyint unsigned NOT NULL DEFAULT '1' COMMENT '0=Sunday ... 6=Saturday',
  `day_of_month` tinyint unsigned NOT NULL DEFAULT '1',
  `output_format` enum('excel','pdf','both') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'both',
  `recipient_emails` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT 'Additional recipients; schedule owner is always included',
  `scope_type` enum('all','region','branch') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'all',
  `scope_id` bigint unsigned DEFAULT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `status` enum('Active','Paused') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Active',
  `next_run_at` datetime DEFAULT NULL COMMENT 'Stored in UTC',
  `retry_at` datetime DEFAULT NULL COMMENT 'Stored in UTC',
  `retry_count` tinyint unsigned NOT NULL DEFAULT '0',
  `last_run_at` datetime DEFAULT NULL,
  `last_success_at` datetime DEFAULT NULL,
  `last_error` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sfs_report_schedule_due` (`enabled`,`status`,`next_run_at`,`retry_at`),
  KEY `idx_sfs_report_schedule_owner` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_report_subscriptions
DROP TABLE IF EXISTS `lead_report_subscriptions`;
CREATE TABLE `lead_report_subscriptions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `frequency` enum('weekly','monthly') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'weekly',
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `recipient_emails` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `last_sent_at` datetime DEFAULT NULL,
  `next_run_at` datetime DEFAULT NULL,
  `last_error` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_report_employee` (`employee_id`),
  KEY `idx_lead_report_due` (`enabled`,`next_run_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lead_sla_policies
DROP TABLE IF EXISTS `lead_sla_policies`;
CREATE TABLE `lead_sla_policies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `status_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_hours` int unsigned NOT NULL DEFAULT '24',
  `escalation_hours` int unsigned NOT NULL DEFAULT '4',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_sla_status` (`status_name`),
  KEY `fk_lead_sla_updated_by` (`updated_by`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: leave_policies
DROP TABLE IF EXISTS `leave_policies`;
CREATE TABLE `leave_policies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `leave_type` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `annual_days` decimal(7,2) DEFAULT NULL,
  `prorate_by_joining_date` tinyint(1) NOT NULL DEFAULT '1',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_leave_policies_type` (`leave_type`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: leave_requests
DROP TABLE IF EXISTS `leave_requests`;
CREATE TABLE `leave_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `manager_id` bigint unsigned DEFAULT NULL,
  `leave_type` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `status` enum('Pending','Approved','Rejected','Cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `remarks` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_leave_employee_dates` (`employee_id`,`start_date`,`end_date`),
  KEY `idx_leave_manager_status` (`manager_id`,`status`),
  KEY `fk_leave_reviewer` (`reviewed_by`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: lenders
DROP TABLE IF EXISTS `lenders`;
CREATE TABLE `lenders` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `dsa_code` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lender_name` (`name`),
  UNIQUE KEY `uq_lender_dsa_code` (`dsa_code`),
  KEY `idx_lender_active` (`is_active`,`name`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: login_security_attempts
DROP TABLE IF EXISTS `login_security_attempts`;
CREATE TABLE `login_security_attempts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_type` enum('customer','employee') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `failed_attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `locked_until` datetime DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_login_security_user` (`user_type`,`user_id`),
  KEY `idx_login_security_lock` (`locked_until`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: notification_delivery_events
DROP TABLE IF EXISTS `notification_delivery_events`;
CREATE TABLE `notification_delivery_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `outbox_id` bigint unsigned NOT NULL,
  `event_type` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `provider_message_id` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_delivery_outbox` (`outbox_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: notification_outbox
DROP TABLE IF EXISTS `notification_outbox`;
CREATE TABLE `notification_outbox` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_key` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` enum('email','sms','whatsapp') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `message` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `query_id` bigint unsigned DEFAULT NULL,
  `status` enum('queued','processing','sent','failed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'queued',
  `attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `next_attempt_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` datetime DEFAULT NULL,
  `last_error` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_outbox_queue` (`status`,`next_attempt_at`,`id`),
  KEY `idx_outbox_user` (`user_type`,`user_id`,`created_at`),
  KEY `idx_outbox_event` (`event_key`,`created_at`),
  KEY `idx_outbox_app` (`application_id`),
  KEY `idx_outbox_query` (`query_id`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: notification_preferences
DROP TABLE IF EXISTS `notification_preferences`;
CREATE TABLE `notification_preferences` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `sms_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `whatsapp_enabled` tinyint(1) NOT NULL DEFAULT '0',
  `in_app_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_notification_preferences_user` (`user_type`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: notifications
DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; user_type identifies account type',
  `user_type` enum('customer','employee','admin','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'customer',
  `application_id` bigint unsigned DEFAULT NULL,
  `channel` enum('email','sms','in_app') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'in_app',
  `event_key` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Queued','Sent','Failed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Queued',
  `detail` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_notif_app` (`application_id`),
  KEY `idx_notif_recipient` (`user_type`,`user_id`,`created_at`),
  KEY `idx_notif_status_date` (`status`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: organization_audit_log
DROP TABLE IF EXISTS `organization_audit_log`;
CREATE TABLE `organization_audit_log` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `actor_employee_id` bigint unsigned DEFAULT NULL,
  `target_employee_id` bigint unsigned DEFAULT NULL,
  `action` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_values` json DEFAULT NULL,
  `new_values` json DEFAULT NULL,
  `reason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_org_audit_target` (`target_employee_id`,`created_at`),
  KEY `idx_org_audit_actor` (`actor_employee_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: organization_branches
DROP TABLE IF EXISTS `organization_branches`;
CREATE TABLE `organization_branches` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `region_id` bigint unsigned DEFAULT NULL,
  `name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `branch_code` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `branch_manager_id` bigint unsigned DEFAULT NULL,
  `address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `branch_number` int unsigned NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_org_branch_name` (`name`),
  UNIQUE KEY `uq_organization_branch_number` (`branch_number`),
  UNIQUE KEY `uq_org_branch_code` (`branch_code`),
  KEY `idx_org_branch_region` (`region_id`,`is_active`),
  KEY `fk_org_branch_manager` (`branch_manager_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: organization_regions
DROP TABLE IF EXISTS `organization_regions`;
CREATE TABLE `organization_regions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `regional_manager_id` bigint unsigned DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_org_region_name` (`name`),
  KEY `fk_org_region_manager` (`regional_manager_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: password_reset_delivery_events
DROP TABLE IF EXISTS `password_reset_delivery_events`;
CREATE TABLE `password_reset_delivery_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` enum('email','whatsapp') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `challenge_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recovery_delivery_user_channel_time` (`user_type`,`user_id`,`channel`,`created_at`),
  KEY `idx_recovery_delivery_challenge` (`challenge_hash`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: password_reset_otps
DROP TABLE IF EXISTS `password_reset_otps`;
CREATE TABLE `password_reset_otps` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `challenge_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `delivery_method` enum('email','mobile','both') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mobile_channel` enum('sms','whatsapp') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `max_attempts` tinyint unsigned NOT NULL DEFAULT '5',
  `resend_count` tinyint unsigned NOT NULL DEFAULT '0',
  `last_sent_at` datetime NOT NULL,
  `verified_at` datetime DEFAULT NULL,
  `reset_token_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reset_expires_at` datetime DEFAULT NULL,
  `consumed_at` datetime DEFAULT NULL,
  `request_ip_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_password_reset_challenge` (`challenge_hash`),
  KEY `idx_password_reset_user_created` (`user_type`,`user_id`,`created_at`),
  KEY `idx_password_reset_expiry` (`expires_at`),
  KEY `idx_password_reset_token` (`reset_token_hash`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: performance_targets
DROP TABLE IF EXISTS `performance_targets`;
CREATE TABLE `performance_targets` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scope_type` enum('employee','branch','region') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `scope_id` bigint unsigned NOT NULL,
  `period_start` date NOT NULL,
  `target_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `set_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_performance_target_scope_period` (`scope_type`,`scope_id`,`period_start`),
  KEY `idx_performance_target_period` (`period_start`,`scope_type`),
  KEY `fk_performance_target_set_by` (`set_by`),
  CONSTRAINT `chk_performance_target_nonnegative` CHECK ((`target_amount` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: queries
DROP TABLE IF EXISTS `queries`;
CREATE TABLE `queries` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_number` varchar(24) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `assigned_employee_id` bigint unsigned DEFAULT NULL,
  `subject` varchar(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'General',
  `status` enum('Open','In Progress','Waiting for Customer','Closed') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `priority` enum('Low','Normal','High','Urgent') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Normal',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_query_ref` (`reference_number`),
  KEY `fk_query_app` (`application_id`),
  KEY `idx_query_customer` (`customer_id`,`status`),
  KEY `idx_query_assignee` (`assigned_employee_id`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: query_messages
DROP TABLE IF EXISTS `query_messages`;
CREATE TABLE `query_messages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `query_id` bigint unsigned NOT NULL,
  `sender_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; sender_type identifies account type',
  `sender_type` enum('customer','employee','admin','sobhi','system') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `message_text` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_qmsg_query_date` (`query_id`,`created_at`),
  KEY `idx_qmsg_sender` (`sender_type`,`sender_user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: website_submissions
DROP TABLE IF EXISTS `website_submissions`;
CREATE TABLE `website_submissions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `submission_type` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(190) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload_json` json NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `lead_source` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Website',
  `lead_source_detail` varchar(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_submission_type_date` (`submission_type`,`created_at`),
  KEY `idx_submission_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Attendance module additions (added for the Sobhakrita employee portal)
CREATE TABLE `attendance_records` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `attendance_date` date NOT NULL,
  `clock_in_at` datetime DEFAULT NULL COMMENT 'UTC timestamp',
  `clock_out_at` datetime DEFAULT NULL COMMENT 'UTC timestamp',
  `worked_minutes` int unsigned NOT NULL DEFAULT 0,
  `status` enum('Incomplete','Present','Late','Half-day','Absent','On Leave','Holiday','Weekly Off') NOT NULL DEFAULT 'Incomplete',
  `regularized` tinyint(1) NOT NULL DEFAULT 0,
  `finalized_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`), UNIQUE KEY `uq_attendance_employee_date` (`employee_id`,`attendance_date`),
  UNIQUE KEY `uq_attendance_id_employee` (`id`,`employee_id`),
  KEY `idx_attendance_date_status` (`attendance_date`,`status`), KEY `idx_attendance_employee_date` (`employee_id`,`attendance_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `attendance_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `attendance_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `event_type` enum('clock_in','clock_out','correction_applied','admin_override') NOT NULL,
  `event_at` datetime NOT NULL COMMENT 'UTC timestamp',
  `actor_employee_id` bigint unsigned DEFAULT NULL,
  `note` varchar(1000) DEFAULT NULL,
  `request_id` varchar(100) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`), KEY `idx_attendance_event_record` (`attendance_id`,`event_at`), KEY `idx_attendance_event_employee` (`employee_id`,`event_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `attendance_correction_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `attendance_date` date NOT NULL,
  `requested_clock_in_at` datetime DEFAULT NULL,
  `requested_clock_out_at` datetime DEFAULT NULL,
  `reason` varchar(2000) NOT NULL,
  `status` enum('Pending','Approved','Rejected','Cancelled') NOT NULL DEFAULT 'Pending',
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_remarks` varchar(2000) DEFAULT NULL,
  `cancelled_by` bigint unsigned DEFAULT NULL,
  `cancelled_at` datetime DEFAULT NULL,
  `pending_employee_id` bigint unsigned GENERATED ALWAYS AS (CASE WHEN `status` = 'Pending' THEN `employee_id` ELSE NULL END) STORED,
  `pending_attendance_date` date GENERATED ALWAYS AS (CASE WHEN `status` = 'Pending' THEN `attendance_date` ELSE NULL END) STORED,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_attendance_one_pending_per_employee_date` (`pending_employee_id`,`pending_attendance_date`),
  KEY `idx_attendance_correction_status_date` (`status`,`attendance_date`), KEY `idx_attendance_correction_employee` (`employee_id`,`attendance_date`),
  CONSTRAINT `chk_attendance_correction_has_time` CHECK (`requested_clock_in_at` IS NOT NULL OR `requested_clock_out_at` IS NOT NULL),
  CONSTRAINT `chk_attendance_correction_time_order` CHECK (`requested_clock_in_at` IS NULL OR `requested_clock_out_at` IS NULL OR `requested_clock_out_at` > `requested_clock_in_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `attendance_policies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `policy_name` varchar(120) NOT NULL DEFAULT 'Standard',
  `shift_start` time NOT NULL DEFAULT '09:00:00',
  `shift_end` time NOT NULL DEFAULT '18:00:00',
  `grace_minutes` smallint unsigned NOT NULL DEFAULT 15,
  `expected_minutes` smallint unsigned NOT NULL DEFAULT 480,
  `effective_from` date NOT NULL,
  `effective_to` date DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT 1,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`), KEY `idx_attendance_policy_effective` (`is_default`,`effective_from`,`effective_to`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `attendance_policies` (`policy_name`,`shift_start`,`shift_end`,`grace_minutes`,`expected_minutes`,`effective_from`,`is_default`) VALUES ('Standard','09:00:00','18:00:00',15,480,'2020-01-01',1);

-- All tables and seed rows now exist. Enable FK checks before adding constraints
-- so MySQL validates the imported data rather than merely recording FK metadata.
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
-- Foreign keys (added after all 64 tables exist; validates existing seed rows)
-- ---------------------------------------------------------------------------
ALTER TABLE `application_assignment_history` ADD CONSTRAINT `fk_assignment_previous` FOREIGN KEY (`previous_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `application_assignment_history` ADD CONSTRAINT `fk_assignment_new` FOREIGN KEY (`new_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `application_assignment_history` ADD CONSTRAINT `fk_assignment_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `applications` ADD CONSTRAINT `fk_app_lender` FOREIGN KEY (`lender_id`) REFERENCES `lenders` (`id`) ON DELETE SET NULL;
ALTER TABLE `applications` ADD CONSTRAINT `fk_app_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `applications` ADD CONSTRAINT `fk_app_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT;
ALTER TABLE `career_application_history` ADD CONSTRAINT `fk_career_history_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_application_history` ADD CONSTRAINT `fk_career_history_actor` FOREIGN KEY (`actor_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_applications` ADD CONSTRAINT `fk_career_application_job` FOREIGN KEY (`job_id`) REFERENCES `career_job_postings` (`id`);
ALTER TABLE `career_applications` ADD CONSTRAINT `fk_career_application_candidate` FOREIGN KEY (`candidate_id`) REFERENCES `career_candidates` (`id`);
ALTER TABLE `career_candidate_documents` ADD CONSTRAINT `fk_candidate_documents_issuer` FOREIGN KEY (`issued_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_candidate_documents` ADD CONSTRAINT `fk_candidate_documents_application` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_candidate_workflow` ADD CONSTRAINT `fk_career_candidate_updater` FOREIGN KEY (`updated_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_interview_panel_members` ADD CONSTRAINT `fk_career_interview_panel_round` FOREIGN KEY (`interview_id`) REFERENCES `career_interviews` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_interview_panel_members` ADD CONSTRAINT `fk_career_interview_panel_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `career_interviews` ADD CONSTRAINT `fk_career_interview_interviewer` FOREIGN KEY (`interviewer_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_interviews` ADD CONSTRAINT `fk_career_interview_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_interviews` ADD CONSTRAINT `fk_career_interview_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_job_postings` ADD CONSTRAINT `fk_career_job_updater` FOREIGN KEY (`updated_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_job_postings` ADD CONSTRAINT `fk_career_job_manager` FOREIGN KEY (`hiring_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_job_postings` ADD CONSTRAINT `fk_career_job_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_offer_approvals` ADD CONSTRAINT `fk_offer_approval_submitter` FOREIGN KEY (`submitted_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_offer_approvals` ADD CONSTRAINT `fk_offer_approval_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_offer_approvals` ADD CONSTRAINT `fk_offer_approval_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_openings` ADD CONSTRAINT `fk_career_opening_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_verifier` FOREIGN KEY (`verified_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_requirement` FOREIGN KEY (`requirement_id`) REFERENCES `career_preoffer_requirements` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_preoffer_requirements` ADD CONSTRAINT `fk_preoffer_req_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_preoffer_requirements` ADD CONSTRAINT `fk_preoffer_req_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `chat_sessions` ADD CONSTRAINT `fk_chat_query` FOREIGN KEY (`query_id`) REFERENCES `queries` (`id`) ON DELETE SET NULL;
ALTER TABLE `chat_sessions` ADD CONSTRAINT `fk_chat_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_compensation_history` ADD CONSTRAINT `fk_employee_comp_history_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_compensation_history` ADD CONSTRAINT `fk_employee_comp_history_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_document_requests` ADD CONSTRAINT `fk_employee_document_request_fulfiller` FOREIGN KEY (`fulfilled_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_document_requests` ADD CONSTRAINT `fk_employee_document_request_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_document_requests` ADD CONSTRAINT `fk_employee_document_request_document` FOREIGN KEY (`fulfilled_document_id`) REFERENCES `employee_hr_documents` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_manager` FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_cancel_reviewer` FOREIGN KEY (`cancellation_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_hr_documents` ADD CONSTRAINT `fk_employee_hr_doc_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_hr_documents` ADD CONSTRAINT `fk_employee_hr_doc_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_notifications` ADD CONSTRAINT `fk_notifications_query` FOREIGN KEY (`query_id`) REFERENCES `queries` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_notifications` ADD CONSTRAINT `fk_notifications_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_notifications` ADD CONSTRAINT `fk_notifications_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_onboarding_approvals` ADD CONSTRAINT `fk_employee_onboarding_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_onboarding_approvals` ADD CONSTRAINT `fk_employee_onboarding_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_onboarding_approvals` ADD CONSTRAINT `fk_employee_onboarding_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_payouts` ADD CONSTRAINT `fk_payouts_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_requester` FOREIGN KEY (`requested_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_regional_reviewer` FOREIGN KEY (`regional_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_regional_manager` FOREIGN KEY (`regional_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_region` FOREIGN KEY (`region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_md_reviewer` FOREIGN KEY (`md_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_hr_reviewer` FOREIGN KEY (`hr_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_branch` FOREIGN KEY (`branch_id`) REFERENCES `organization_branches` (`id`) ON DELETE SET NULL;
ALTER TABLE `employees` ADD CONSTRAINT `fk_employee_org_region` FOREIGN KEY (`region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `employees` ADD CONSTRAINT `fk_employee_org_branch` FOREIGN KEY (`branch_id`) REFERENCES `organization_branches` (`id`) ON DELETE SET NULL;
ALTER TABLE `employees` ADD CONSTRAINT `fk_employee_manager` FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_region` FOREIGN KEY (`target_region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_last_employee` FOREIGN KEY (`last_assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_created_by` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_branch` FOREIGN KEY (`target_branch_id`) REFERENCES `organization_branches` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_followups` ADD CONSTRAINT `fk_lead_followup_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_followups` ADD CONSTRAINT `fk_lead_followup_created_by` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_followups` ADD CONSTRAINT `fk_lead_followup_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_management_alerts` ADD CONSTRAINT `fk_lead_alert_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_management_alerts` ADD CONSTRAINT `fk_lead_alert_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_management_followups` ADD CONSTRAINT `fk_lmf_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_management_followups` ADD CONSTRAINT `fk_lmf_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_management_followups` ADD CONSTRAINT `fk_lmf_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_report_subscriptions` ADD CONSTRAINT `fk_lead_report_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_sla_policies` ADD CONSTRAINT `fk_lead_sla_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `leave_requests` ADD CONSTRAINT `fk_leave_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `leave_requests` ADD CONSTRAINT `fk_leave_manager` FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `leave_requests` ADD CONSTRAINT `fk_leave_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `notification_delivery_events` ADD CONSTRAINT `fk_delivery_outbox` FOREIGN KEY (`outbox_id`) REFERENCES `notification_outbox` (`id`) ON DELETE CASCADE;
ALTER TABLE `organization_audit_log` ADD CONSTRAINT `fk_org_audit_target` FOREIGN KEY (`target_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_audit_log` ADD CONSTRAINT `fk_org_audit_actor` FOREIGN KEY (`actor_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_branches` ADD CONSTRAINT `fk_org_branch_region` FOREIGN KEY (`region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_branches` ADD CONSTRAINT `fk_org_branch_manager` FOREIGN KEY (`branch_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_regions` ADD CONSTRAINT `fk_org_region_manager` FOREIGN KEY (`regional_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `performance_targets` ADD CONSTRAINT `fk_performance_target_set_by` FOREIGN KEY (`set_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `queries` ADD CONSTRAINT `fk_query_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `queries` ADD CONSTRAINT `fk_query_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE;
ALTER TABLE `queries` ADD CONSTRAINT `fk_query_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `attendance_records` ADD CONSTRAINT `fk_attendance_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `attendance_events` ADD CONSTRAINT `fk_attendance_event_actor` FOREIGN KEY (`actor_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `attendance_events` ADD CONSTRAINT `fk_attendance_event_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `attendance_events` ADD CONSTRAINT `fk_attendance_event_record_employee` FOREIGN KEY (`attendance_id`,`employee_id`) REFERENCES `attendance_records` (`id`,`employee_id`) ON DELETE RESTRICT;
ALTER TABLE `attendance_events` ADD CONSTRAINT `fk_attendance_event_record` FOREIGN KEY (`attendance_id`) REFERENCES `attendance_records` (`id`) ON DELETE RESTRICT;
ALTER TABLE `attendance_correction_requests` ADD CONSTRAINT `fk_attendance_correction_canceller` FOREIGN KEY (`cancelled_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `attendance_correction_requests` ADD CONSTRAINT `fk_attendance_correction_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `attendance_correction_requests` ADD CONSTRAINT `fk_attendance_correction_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `attendance_policies` ADD CONSTRAINT `fk_attendance_policy_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;



ALTER TABLE `application_history` ADD CONSTRAINT `fk_hist_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `chat_messages` ADD CONSTRAINT `fk_chatmsg_session` FOREIGN KEY (`session_id`) REFERENCES `chat_sessions` (`id`) ON DELETE CASCADE;
ALTER TABLE `document_requests` ADD CONSTRAINT `fk_docreq_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `documents` ADD CONSTRAINT `fk_document_request` FOREIGN KEY (`request_id`) REFERENCES `document_requests` (`id`) ON DELETE CASCADE;
ALTER TABLE `documents` ADD CONSTRAINT `fk_documents_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL;
ALTER TABLE `documents` ADD CONSTRAINT `fk_documents_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `notifications` ADD CONSTRAINT `fk_notif_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `query_messages` ADD CONSTRAINT `fk_qmsg_query` FOREIGN KEY (`query_id`) REFERENCES `queries` (`id`) ON DELETE CASCADE;
-- Read-only import verification. Expected: 64 tables, 64 primary keys, 106 FKs.
SELECT COUNT(*) AS imported_table_count
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE';

SELECT COUNT(*) AS imported_foreign_key_count
FROM information_schema.referential_constraints
WHERE constraint_schema = DATABASE();

SELECT id, full_name, designation, manager_id, region_id, branch_id
FROM employees
ORDER BY id;

-- EXPORT COMPLETE: 64 InnoDB tables, 64 primary keys and 106 foreign keys.

