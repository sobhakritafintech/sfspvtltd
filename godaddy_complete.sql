-- ============================================================================
-- Sobhakrita Fintech Solutions: consolidated GoDaddy MySQL install
-- File: godaddy_complete.sql
-- Source schema/data: supplied sobhakrita_godaddy_export_new.sql (59 tables,
-- 26 data INSERT statements / 206 existing rows) plus only the reference defaults present in the
-- application's database/SFS-COMPLETE-FRESH-INSTALL.sql.
--
-- TARGET: MySQL 8.0.16+ (recommended: current MySQL 8.0/8.4 with InnoDB).
-- JSON columns/functions and the application use MySQL 8-compatible behavior.
-- Confirm the exact GoDaddy database engine/version before import. The source
-- export's server banner is not sufficient to establish the target version.
--
-- IMPORT MODE: for a NEW, EMPTY, dedicated application database only.
-- This script intentionally contains no DROP DATABASE, DROP TABLE, CREATE USER,
-- GRANT, DEFINER, stored routine, trigger, event, or privileged global setting.
-- It is NOT an in-place upgrade script for an existing live database.
--
-- BACKUP: take a complete database backup before import. If target database is
-- not empty, stop and obtain a schema/data reconciliation plan before running.
-- Select the target database in phpMyAdmin first; this script does not create it.
--
-- APPLICATION LOGIC: the two root@localhost application snapshot triggers in
-- the supplied export are intentionally omitted. The Node.js API already writes
-- assigned_branch_id_snapshot and assigned_region_id_snapshot on every located
-- application insert/reassignment/offboarding allocation path. See DATABASE_AUDIT.md.
--
-- DATA: all 206 existing rows in the supplied export are preserved. Tables with
-- no INSERT statements remain empty. No customer or loan-application records
-- were present in the export; career ATS records are included. No values are invented.
--
-- MANUAL OPERATIONS: create the GoDaddy database and database user in the hosting
-- control panel, grant only the permissions GoDaddy's UI supports, set DB_* env
-- variables, and configure a persistent PRIVATE upload directory/storage before
-- enabling document uploads. Do not put private documents in public/assets.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- 1. Complete table structure (all 59 tables from the supplied export).
-- Foreign-key clauses are added after data load so cyclic org references are
-- created safely; all indexes and column definitions remain in the table DDL.
-- ---------------------------------------------------------------------------
CREATE TABLE `account_reference_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `account_type` enum('customer','employee') COLLATE utf8mb4_unicode_ci NOT NULL,
  `account_id` bigint unsigned NOT NULL,
  `encrypted_details` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_account_reference_owner` (`account_type`,`account_id`),
  KEY `idx_account_reference_updated` (`updated_at`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `application_assignment_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `previous_employee_id` bigint unsigned DEFAULT NULL,
  `new_employee_id` bigint unsigned DEFAULT NULL,
  `changed_by` bigint unsigned DEFAULT NULL,
  `changed_by_type` enum('employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `reason` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment_app_date` (`application_id`,`created_at`),
  KEY `idx_assignment_previous` (`previous_employee_id`,`created_at`),
  KEY `idx_assignment_new` (`new_employee_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `application_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `actor_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see actor_user_type',
  `actor_user_type` enum('customer','employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `event_type` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_value` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `new_value` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `note` text COLLATE utf8mb4_unicode_ci,
  `visibility` enum('customer','internal') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'customer',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_hist_app_date` (`application_id`,`created_at`),
  KEY `idx_hist_actor` (`actor_user_type`,`actor_user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `applications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_number` varchar(24) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `assigned_employee_id` bigint unsigned DEFAULT NULL,
  `assigned_branch_id_snapshot` bigint unsigned DEFAULT NULL,
  `assigned_region_id_snapshot` bigint unsigned DEFAULT NULL,
  `lender_id` bigint unsigned DEFAULT NULL,
  `application_type` enum('loan','insurance') COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_name` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(190) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload_json` json NOT NULL,
  `encrypted_payload` mediumtext COLLATE utf8mb4_unicode_ci COMMENT 'AES-256-GCM encrypted applicant KYC and address details',
  `status` enum('Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Agreement Pending','Disbursal in Progress','Disbursed','Rejected','Withdrawn','Closed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Submitted',
  `priority` enum('Low','Normal','High','Urgent') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Normal',
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  `lead_source` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Unknown',
  `lead_source_detail` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lost_reason` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lost_reason_note` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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

CREATE TABLE `audit_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `actor_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; actor_user_type identifies account type',
  `actor_user_type` enum('customer','employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `action` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_type` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` bigint unsigned DEFAULT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `details_json` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_entity` (`entity_type`,`entity_id`,`created_at`),
  KEY `idx_audit_actor_date` (`actor_user_type`,`actor_user_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=321 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `auth_sessions` (
  `token_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`token_hash`),
  KEY `idx_auth_sessions_user` (`user_type`,`user_id`),
  KEY `idx_auth_sessions_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_application_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `from_stage` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `to_stage` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `action_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_employee_id` bigint unsigned DEFAULT NULL,
  `actor_label` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Candidate',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_career_history_app` (`application_id`,`created_at`),
  KEY `fk_career_history_actor` (`actor_employee_id`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_applications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_number` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `job_id` bigint unsigned NOT NULL,
  `candidate_id` bigint unsigned NOT NULL,
  `stage` enum('Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Received',
  `status` enum('Open','Closed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `resume_path` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resume_original_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resume_mime_type` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resume_size_bytes` int unsigned DEFAULT NULL,
  `cover_note` text COLLATE utf8mb4_unicode_ci,
  `rejection_reason` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `source` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Careers Website',
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `application_number` (`application_number`),
  KEY `idx_career_application_job_stage` (`job_id`,`stage`,`status`,`submitted_at`),
  KEY `idx_career_application_candidate` (`candidate_id`,`submitted_at`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_candidate_documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `document_type` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'application/pdf',
  `size_bytes` int unsigned NOT NULL,
  `issued_by` bigint unsigned NOT NULL,
  `effective_date` date DEFAULT NULL,
  `reference_number` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `idx_candidate_documents_application` (`application_id`,`created_at`),
  KEY `fk_candidate_documents_issuer` (`issued_by`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_candidate_workflow` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `submission_id` bigint unsigned NOT NULL,
  `stage` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Applied',
  `interview_at` datetime DEFAULT NULL,
  `assigned_interviewer` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_career_candidate_submission` (`submission_id`),
  KEY `idx_career_candidate_stage` (`stage`,`updated_at`),
  KEY `fk_career_candidate_updater` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_candidates` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `candidate_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(254) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL,
  `current_location` varchar(180) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `experience` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `aadhaar_match_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mobile_match_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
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

CREATE TABLE `career_interview_panel_members` (
  `interview_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`interview_id`,`employee_id`),
  KEY `idx_career_interview_panel_employee` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_interviews` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `round_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `scheduled_at` datetime DEFAULT NULL,
  `interviewer_employee_id` bigint unsigned DEFAULT NULL,
  `status` enum('Scheduled','Completed','Cancelled','No Show') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Scheduled',
  `feedback` text COLLATE utf8mb4_unicode_ci,
  `rating` tinyint unsigned DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_career_interview_app` (`application_id`,`scheduled_at`),
  KEY `fk_career_interview_interviewer` (`interviewer_employee_id`),
  KEY `fk_career_interview_creator` (`created_by`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_job_postings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `job_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location` varchar(180) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employment_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Full-time',
  `experience_min` decimal(4,1) DEFAULT NULL,
  `experience_max` decimal(4,1) DEFAULT NULL,
  `openings` int unsigned NOT NULL DEFAULT '1',
  `description` mediumtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `qualifications` text COLLATE utf8mb4_unicode_ci,
  `salary_range` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hiring_manager_id` bigint unsigned DEFAULT NULL,
  `status` enum('Draft','Pending Approval','Published','Paused','Closed','Archived') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Draft',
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

CREATE TABLE `career_offer_approvals` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `annual_ctc` decimal(14,2) NOT NULL,
  `monthly_ctc` decimal(14,2) NOT NULL,
  `fixed_pay` decimal(14,2) NOT NULL DEFAULT '0.00',
  `variable_pay` decimal(14,2) NOT NULL DEFAULT '0.00',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `status` enum('Pending MD Approval','Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending MD Approval',
  `submitted_by` bigint unsigned NOT NULL,
  `submitted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_offer_approval_app` (`application_id`,`status`),
  KEY `idx_offer_approval_status` (`status`,`submitted_at`),
  KEY `fk_offer_approval_submitter` (`submitted_by`),
  KEY `fk_offer_approval_reviewer` (`reviewed_by`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_openings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chittoor, Andhra Pradesh',
  `employment_type` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Full-time',
  `description` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `qualifications` text COLLATE utf8mb4_unicode_ci,
  `closing_date` date DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '1',
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_career_openings_published` (`is_published`,`closing_date`),
  KEY `fk_career_opening_creator` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `career_preoffer_documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `requirement_id` bigint unsigned DEFAULT NULL,
  `document_title` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` int unsigned NOT NULL,
  `uploaded_by` bigint unsigned NOT NULL,
  `upload_source` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'HR Uploaded - Received via Email',
  `verification_status` enum('Pending','Verified','Rejected','Needs Clarification') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `verification_note` varchar(1500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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

CREATE TABLE `career_preoffer_requirements` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `document_title` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_mandatory` tinyint(1) NOT NULL DEFAULT '1',
  `created_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_preoffer_req_app` (`application_id`),
  KEY `fk_preoffer_req_creator` (`created_by`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chat_messages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `session_id` bigint unsigned NOT NULL,
  `sender_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; sender_type identifies account type',
  `sender_type` enum('customer','sobhi','employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL,
  `message_text` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_chatmsg_session_date` (`session_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=53 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chat_sessions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` bigint unsigned NOT NULL,
  `query_id` bigint unsigned DEFAULT NULL,
  `status` enum('Open','Closed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `close_consented_at` datetime DEFAULT NULL,
  `started_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_chat_query` (`query_id`),
  KEY `idx_chat_customer_status` (`customer_id`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `customers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(190) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `email_verified_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at` datetime DEFAULT NULL,
  `phone_verified_at` datetime DEFAULT NULL,
  `google_sub` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_customers_phone` (`phone`),
  UNIQUE KEY `uq_customers_email` (`email`),
  UNIQUE KEY `uq_customers_google_sub` (`google_sub`),
  KEY `idx_customers_active` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `document_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `requested_by` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see requested_by_type',
  `requested_by_type` enum('customer','employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'system',
  `document_name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `instructions` text COLLATE utf8mb4_unicode_ci,
  `due_at` datetime DEFAULT NULL,
  `status` enum('Requested','Uploaded','Accepted','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Requested',
  `reviewed_by` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see reviewed_by_type',
  `reviewed_by_type` enum('customer','employee','admin','system') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `review_note` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_docreq_app_status` (`application_id`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `request_id` bigint unsigned DEFAULT NULL,
  `customer_id` bigint unsigned DEFAULT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `category` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uploaded_by` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; see uploaded_by_type',
  `uploaded_by_type` enum('customer','employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'customer',
  `original_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `storage_path` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mime_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` bigint unsigned NOT NULL,
  `review_status` enum('Pending','Accepted','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_documents_request` (`request_id`,`created_at`),
  KEY `idx_documents_application_id` (`application_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_code_sequences` (
  `branch_number` int unsigned NOT NULL,
  `last_employee_number` int unsigned NOT NULL DEFAULT '0',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`branch_number`),
  CONSTRAINT `chk_employee_code_sequence_range` CHECK (((`branch_number` <= 999) and (`last_employee_number` <= 999)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_compensation_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `annual_ctc` decimal(14,2) NOT NULL,
  `monthly_ctc` decimal(14,2) NOT NULL,
  `effective_from` date NOT NULL,
  `change_reason` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_comp_history_creator` (`created_by`),
  KEY `idx_employee_compensation_latest` (`employee_id`,`effective_from`,`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_document_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `document_type` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Pending','In Progress','Fulfilled','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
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

CREATE TABLE `employee_exit_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `manager_id` bigint unsigned NOT NULL,
  `reason` varchar(2000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `requested_last_working_day` date NOT NULL,
  `approved_last_working_day` date DEFAULT NULL,
  `status` enum('Pending','Approved','Rejected','Cancellation Pending','Cancelled','Completed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `manager_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `cancellation_reason` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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

CREATE TABLE `employee_hr_documents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `category` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` bigint unsigned NOT NULL,
  `uploaded_by` bigint unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_hr_doc_uploader` (`uploaded_by`),
  KEY `idx_employee_hr_doc_owner` (`employee_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `query_id` bigint unsigned DEFAULT NULL,
  `event_key` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `detail` text COLLATE utf8mb4_unicode_ci,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_employee_created` (`employee_id`,`created_at`),
  KEY `idx_notifications_application` (`application_id`),
  KEY `idx_notifications_query` (`query_id`)
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_onboarding_approvals` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `created_by` bigint unsigned NOT NULL,
  `status` enum('Pending MD Approval','Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending MD Approval',
  `reason` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `proposed_annual_ctc` decimal(14,2) DEFAULT NULL,
  `proposed_monthly_ctc` decimal(14,2) DEFAULT NULL,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `appointment_letter_sent_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employee_onboarding_employee` (`employee_id`),
  KEY `idx_employee_onboarding_status_created` (`status`,`created_at`),
  KEY `idx_employee_onboarding_creator` (`created_by`,`created_at`),
  KEY `fk_employee_onboarding_reviewer` (`reviewed_by`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_payouts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `period_label` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `period_start` date DEFAULT NULL,
  `payment_date` date DEFAULT NULL,
  `gross_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `deductions` decimal(12,2) NOT NULL DEFAULT '0.00',
  `net_amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `status` enum('Pending','Paid','On Hold') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `reference` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employee_payout_period` (`employee_id`,`period_label`),
  KEY `idx_payouts_employee_date` (`employee_id`,`payment_date`),
  KEY `idx_payouts_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `employee_promotion_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `requested_by` bigint unsigned NOT NULL,
  `branch_id` bigint unsigned DEFAULT NULL,
  `region_id` bigint unsigned DEFAULT NULL,
  `current_designation` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `proposed_designation` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `proposed_annual_ctc` decimal(14,2) DEFAULT NULL,
  `reason` varchar(2000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Pending Regional Review','Pending HR Approval','Pending MD Approval','Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending Regional Review',
  `regional_manager_id` bigint unsigned DEFAULT NULL,
  `regional_reviewed_by` bigint unsigned DEFAULT NULL,
  `regional_reviewed_at` datetime DEFAULT NULL,
  `regional_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hr_reviewed_by` bigint unsigned DEFAULT NULL,
  `hr_reviewed_at` datetime DEFAULT NULL,
  `hr_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `md_reviewed_by` bigint unsigned DEFAULT NULL,
  `md_reviewed_at` datetime DEFAULT NULL,
  `md_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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

CREATE TABLE `employees` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `first_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('employee','admin') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'employee',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `must_change_password` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at` datetime DEFAULT NULL,
  `team_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Operations',
  `job_title` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Employee',
  `manager_id` bigint unsigned DEFAULT NULL,
  `employee_code` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employment_type` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Full-time',
  `date_of_joining` date DEFAULT NULL,
  `esic_number` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uan_number` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `biography` text COLLATE utf8mb4_unicode_ci,
  `date_of_birth` date DEFAULT NULL,
  `gender` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_line1` varchar(190) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_line2` varchar(190) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `district` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mandal` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `state` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `postal_code` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_contact_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_contact_relationship` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_contact_phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email_verified_at` datetime DEFAULT NULL,
  `phone_verified_at` datetime DEFAULT NULL,
  `designation` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Employee',
  `region_id` bigint unsigned DEFAULT NULL,
  `branch_id` bigint unsigned DEFAULT NULL,
  `employment_status` enum('Pending','Active','On Leave','Notice Period','Exited') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Active',
  `role_effective_from` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employees_email` (`email`),
  UNIQUE KEY `uq_employees_phone` (`phone`),
  KEY `idx_employees_role_active` (`role`,`is_active`),
  KEY `idx_employee_team` (`team_name`,`is_active`),
  KEY `idx_employee_manager` (`manager_id`),
  KEY `idx_employee_designation_active` (`designation`,`is_active`),
  KEY `idx_employee_region_branch` (`region_id`,`branch_id`,`is_active`),
  KEY `fk_employee_org_branch` (`branch_id`)
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `holidays` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `holiday_date` date NOT NULL,
  `holiday_name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_holidays_date` (`holiday_date`),
  KEY `idx_holidays_date` (`holiday_date`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lead_allocation_rules` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scope_type` enum('global','region','branch') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'global',
  `scope_id` bigint unsigned NOT NULL DEFAULT '0',
  `strategy` enum('least_loaded','round_robin') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'least_loaded',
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

CREATE TABLE `lead_followups` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `due_at` datetime NOT NULL,
  `note` varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Pending','Completed','Cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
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

CREATE TABLE `lead_management_alerts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned DEFAULT NULL,
  `alert_type` enum('sla_breach','stale_lead','unassigned_lead','duplicate_lead','followup_overdue') COLLATE utf8mb4_unicode_ci NOT NULL,
  `severity` enum('info','warning','critical') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'warning',
  `title` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `dedupe_key` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `assigned_employee_id` bigint unsigned DEFAULT NULL,
  `status` enum('Open','Acknowledged','Resolved') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `acknowledged_at` datetime DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_alert_dedupe` (`dedupe_key`),
  KEY `idx_lead_alert_status_date` (`status`,`created_at`),
  KEY `idx_lead_alert_employee` (`assigned_employee_id`,`status`),
  KEY `fk_lead_alert_application` (`application_id`)
) ENGINE=InnoDB AUTO_INCREMENT=185 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lead_management_followups` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint unsigned NOT NULL,
  `employee_id` bigint unsigned NOT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `message` varchar(1500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Open','Acknowledged','In Progress','Response Submitted','Resolved') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `response_text` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resolution_note` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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

CREATE TABLE `lead_management_report_runs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `schedule_id` bigint unsigned DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `schedule_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `frequency` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `report_types` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `format` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient_emails` text COLLATE utf8mb4_unicode_ci,
  `status` enum('Processing','Sent','Retrying','Failed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Processing',
  `attempt_number` tinyint unsigned NOT NULL DEFAULT '1',
  `recipient_count` smallint unsigned NOT NULL DEFAULT '0',
  `row_count` int unsigned NOT NULL DEFAULT '0',
  `started_at` datetime NOT NULL,
  `completed_at` datetime DEFAULT NULL,
  `error_message` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sfs_report_runs_schedule_date` (`schedule_id`,`started_at`),
  KEY `idx_sfs_report_runs_status_date` (`status`,`started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lead_management_report_schedules` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `created_by` bigint unsigned NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `report_types` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `frequency` enum('daily','weekly','monthly') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'weekly',
  `run_time` time NOT NULL DEFAULT '09:00:00',
  `day_of_week` tinyint unsigned NOT NULL DEFAULT '1' COMMENT '0=Sunday ... 6=Saturday',
  `day_of_month` tinyint unsigned NOT NULL DEFAULT '1',
  `output_format` enum('excel','pdf','both') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'both',
  `recipient_emails` text COLLATE utf8mb4_unicode_ci COMMENT 'Additional recipients; schedule owner is always included',
  `scope_type` enum('all','region','branch') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'all',
  `scope_id` bigint unsigned DEFAULT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `status` enum('Active','Paused') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Active',
  `next_run_at` datetime DEFAULT NULL COMMENT 'Stored in UTC',
  `retry_at` datetime DEFAULT NULL COMMENT 'Stored in UTC',
  `retry_count` tinyint unsigned NOT NULL DEFAULT '0',
  `last_run_at` datetime DEFAULT NULL,
  `last_success_at` datetime DEFAULT NULL,
  `last_error` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sfs_report_schedule_due` (`enabled`,`status`,`next_run_at`,`retry_at`),
  KEY `idx_sfs_report_schedule_owner` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lead_report_subscriptions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `frequency` enum('weekly','monthly') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'weekly',
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `recipient_emails` text COLLATE utf8mb4_unicode_ci,
  `last_sent_at` datetime DEFAULT NULL,
  `next_run_at` datetime DEFAULT NULL,
  `last_error` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_report_employee` (`employee_id`),
  KEY `idx_lead_report_due` (`enabled`,`next_run_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lead_sla_policies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `status_name` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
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

CREATE TABLE `leave_policies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `leave_type` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `annual_days` decimal(7,2) DEFAULT NULL,
  `prorate_by_joining_date` tinyint(1) NOT NULL DEFAULT '1',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_leave_policies_type` (`leave_type`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `leave_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `employee_id` bigint unsigned NOT NULL,
  `manager_id` bigint unsigned DEFAULT NULL,
  `leave_type` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `reason` text COLLATE utf8mb4_unicode_ci,
  `status` enum('Pending','Approved','Rejected','Cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `remarks` text COLLATE utf8mb4_unicode_ci,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_leave_employee_dates` (`employee_id`,`start_date`,`end_date`),
  KEY `idx_leave_manager_status` (`manager_id`,`status`),
  KEY `fk_leave_reviewer` (`reviewed_by`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lenders` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `dsa_code` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lender_name` (`name`),
  UNIQUE KEY `uq_lender_dsa_code` (`dsa_code`),
  KEY `idx_lender_active` (`is_active`,`name`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `login_security_attempts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_type` enum('customer','employee') COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `failed_attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `locked_until` datetime DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_login_security_user` (`user_type`,`user_id`),
  KEY `idx_login_security_lock` (`locked_until`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `notification_delivery_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `outbox_id` bigint unsigned NOT NULL,
  `event_type` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `provider_message_id` varchar(190) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_delivery_outbox` (`outbox_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `notification_outbox` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_key` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` enum('email','sms','whatsapp') COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `query_id` bigint unsigned DEFAULT NULL,
  `status` enum('queued','processing','sent','failed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'queued',
  `attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `next_attempt_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` datetime DEFAULT NULL,
  `last_error` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_outbox_queue` (`status`,`next_attempt_at`,`id`),
  KEY `idx_outbox_user` (`user_type`,`user_id`,`created_at`),
  KEY `idx_outbox_event` (`event_key`,`created_at`),
  KEY `idx_outbox_app` (`application_id`),
  KEY `idx_outbox_query` (`query_id`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `notification_preferences` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') COLLATE utf8mb4_unicode_ci NOT NULL,
  `email_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `sms_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `whatsapp_enabled` tinyint(1) NOT NULL DEFAULT '0',
  `in_app_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_notification_preferences_user` (`user_type`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; user_type identifies account type',
  `user_type` enum('customer','employee','admin','system') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'customer',
  `application_id` bigint unsigned DEFAULT NULL,
  `channel` enum('email','sms','in_app') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'in_app',
  `event_key` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Queued','Sent','Failed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Queued',
  `detail` text COLLATE utf8mb4_unicode_ci,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_notif_app` (`application_id`),
  KEY `idx_notif_recipient` (`user_type`,`user_id`,`created_at`),
  KEY `idx_notif_status_date` (`status`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `organization_audit_log` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `actor_employee_id` bigint unsigned DEFAULT NULL,
  `target_employee_id` bigint unsigned DEFAULT NULL,
  `action` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_values` json DEFAULT NULL,
  `new_values` json DEFAULT NULL,
  `reason` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_org_audit_target` (`target_employee_id`,`created_at`),
  KEY `idx_org_audit_actor` (`actor_employee_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `organization_branches` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `region_id` bigint unsigned DEFAULT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `branch_code` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `branch_manager_id` bigint unsigned DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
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

CREATE TABLE `organization_regions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `regional_manager_id` bigint unsigned DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_org_region_name` (`name`),
  KEY `fk_org_region_manager` (`regional_manager_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `password_reset_delivery_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee') COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` enum('email','whatsapp') COLLATE utf8mb4_unicode_ci NOT NULL,
  `challenge_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recovery_delivery_user_channel_time` (`user_type`,`user_id`,`channel`,`created_at`),
  KEY `idx_recovery_delivery_challenge` (`challenge_hash`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `password_reset_otps` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `challenge_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `user_type` enum('customer','employee','admin') COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `delivery_method` enum('email','mobile','both') COLLATE utf8mb4_unicode_ci NOT NULL,
  `mobile_channel` enum('sms','whatsapp') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `max_attempts` tinyint unsigned NOT NULL DEFAULT '5',
  `resend_count` tinyint unsigned NOT NULL DEFAULT '0',
  `last_sent_at` datetime NOT NULL,
  `verified_at` datetime DEFAULT NULL,
  `reset_token_hash` char(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reset_expires_at` datetime DEFAULT NULL,
  `consumed_at` datetime DEFAULT NULL,
  `request_ip_hash` char(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_password_reset_challenge` (`challenge_hash`),
  KEY `idx_password_reset_user_created` (`user_type`,`user_id`,`created_at`),
  KEY `idx_password_reset_expiry` (`expires_at`),
  KEY `idx_password_reset_token` (`reset_token_hash`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `performance_targets` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scope_type` enum('employee','branch','region') COLLATE utf8mb4_unicode_ci NOT NULL,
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

CREATE TABLE `queries` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_number` varchar(24) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `application_id` bigint unsigned DEFAULT NULL,
  `assigned_employee_id` bigint unsigned DEFAULT NULL,
  `subject` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'General',
  `status` enum('Open','In Progress','Waiting for Customer','Closed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Open',
  `priority` enum('Low','Normal','High','Urgent') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Normal',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `closed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_query_ref` (`reference_number`),
  KEY `fk_query_app` (`application_id`),
  KEY `idx_query_customer` (`customer_id`,`status`),
  KEY `idx_query_assignee` (`assigned_employee_id`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `query_messages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `query_id` bigint unsigned NOT NULL,
  `sender_user_id` bigint unsigned DEFAULT NULL COMMENT 'Polymorphic account ID; sender_type identifies account type',
  `sender_type` enum('customer','employee','admin','sobhi','system') COLLATE utf8mb4_unicode_ci NOT NULL,
  `message_text` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_qmsg_query_date` (`query_id`,`created_at`),
  KEY `idx_qmsg_sender` (`sender_type`,`sender_user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `website_submissions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `submission_type` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(190) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload_json` json NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `lead_source` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Website',
  `lead_source_detail` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_submission_type_date` (`submission_type`,`created_at`),
  KEY `idx_submission_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 2. Existing application data from the supplied database export.
-- ---------------------------------------------------------------------------
-- Existing export data: `audit_logs`
INSERT INTO `audit_logs` VALUES (211,11,'admin','account.login','admin',11,NULL,'{}','2026-11-25 15:21:30'),(212,11,'admin','lender.create','lender',2,NULL,'{\"name\": \"Piramal Finanace\", \"dsaCode\": \"PIR12345\"}','2026-11-25 17:59:04'),(213,11,'admin','organization.region.create','organization_region',5,NULL,'{\"name\": \"Chittoor\", \"managerId\": null}','2026-11-25 18:25:06'),(214,11,'admin','organization.branch.create','organization_branch',5,NULL,'{\"code\": \"SFSCTR001\", \"name\": \"Chittoor\", \"regionId\": 5, \"managerId\": null, \"branchNumber\": 1}','2026-11-25 18:26:55'),(215,11,'admin','organization.region.update','organization_region',5,NULL,'{\"name\": \"Chittoor\", \"managerId\": 31}','2026-11-25 18:31:18'),(216,11,'admin','account.logout','admin',11,NULL,'{}','2026-11-25 18:45:30'),(217,31,'employee','account.login','employee',31,NULL,'{}','2026-11-25 18:45:56'),(218,31,'employee','account.password_change','employees',31,NULL,'{}','2026-11-25 18:46:41'),(219,31,'employee','organization.branch.update','organization_branch',5,NULL,'{\"code\": \"SFSCTR001\", \"name\": \"Chittoor\", \"regionId\": 5, \"managerId\": 33}','2026-11-25 21:01:24'),(220,31,'employee','account.logout','employee',31,NULL,'{}','2026-11-25 21:04:31'),(221,33,'employee','account.login','employee',33,NULL,'{}','2026-11-25 21:04:50'),(222,33,'employee','account.password_change','employees',33,NULL,'{}','2026-11-25 21:05:11'),(223,33,'employee','account.login','employee',33,NULL,'{}','2026-11-25 21:05:29'),(224,33,'employee','account.login','employee',33,NULL,'{}','2026-11-25 21:05:51'),(225,33,'employee','account.login','employee',33,NULL,'{}','2026-11-25 21:07:10'),(226,32,'employee','account.login','employee',32,NULL,'{}','2026-11-25 21:07:37'),(227,32,'employee','account.password_change','employees',32,NULL,'{}','2026-11-25 21:08:10'),(228,32,'employee','account.logout','employee',32,NULL,'{}','2026-11-25 22:54:08'),(229,33,'employee','account.login','employee',33,NULL,'{}','2026-11-25 22:54:25'),(230,33,'employee','account.login','employee',33,NULL,'{}','2026-11-25 22:54:52'),(231,32,'employee','account.login','employee',32,NULL,'{}','2026-11-25 22:56:56'),(232,33,'employee','account.login','employee',33,NULL,'{}','2026-11-26 22:07:45'),(233,33,'employee','account.logout','employee',33,NULL,'{}','2026-11-26 22:22:21'),(234,32,'employee','account.login','employee',32,NULL,'{}','2026-11-26 22:23:08'),(235,32,'employee','account.logout','employee',32,NULL,'{}','2026-11-26 22:25:03'),(236,11,'admin','account.login','admin',11,NULL,'{}','2026-11-26 22:25:25'),(237,11,'admin','account.logout','admin',11,NULL,'{}','2026-11-26 22:25:48'),(238,33,'employee','account.login','employee',33,NULL,'{}','2026-11-26 22:26:20'),(239,33,'employee','account.logout','employee',33,NULL,'{}','2026-11-26 22:27:50'),(240,32,'employee','account.login','employee',32,NULL,'{}','2026-11-26 22:28:07'),(241,32,'employee','organization.employee.create.pending_approval','employee',34,NULL,'{\"branchId\": 5, \"regionId\": 5, \"managerId\": 33, \"designation\": \"Employee\", \"employeeCode\": \"SFS001001\"}','2026-11-26 22:52:29'),(242,32,'employee','account.logout','employee',32,NULL,'{}','2026-11-26 22:53:46'),(243,11,'admin','account.login','admin',11,NULL,'{}','2026-11-26 22:54:11'),(244,11,'admin','organization.employee_onboarding.review','employee_onboarding_approval',1,NULL,'{\"decision\": \"Approved\", \"employeeId\": 34}','2026-11-26 23:03:59'),(245,11,'admin','account.logout','admin',11,NULL,'{}','2026-11-26 23:04:08'),(246,32,'employee','account.login','employee',32,NULL,'{}','2026-11-26 23:05:08'),(247,32,'employee','employee.hr_document.appointment_letter_issue','employee_hr_document',1,NULL,'{\"emailed\": true, \"reference\": \"HR-34-APPOINTMENT-1795714519597\", \"employeeId\": 34}','2026-11-26 23:05:25'),(248,32,'employee','account.logout','employee',32,NULL,'{}','2026-11-26 23:08:26'),(249,34,'employee','account.login','employee',34,NULL,'{}','2026-11-26 23:08:55'),(250,34,'employee','account.login','employee',34,NULL,'{}','2026-11-26 23:10:52'),(251,34,'employee','employee.hr_document.generate','employee',34,NULL,'{\"reference\": \"HR-34-APPOINTMENT-LETTER-1795714935814\", \"documentType\": \"appointment-letter\"}','2026-11-26 23:12:15'),(252,34,'employee','employee.hr_document.generate','employee',34,NULL,'{\"reference\": \"HR-34-SALARY-CERTIFICATE-1795714951549\", \"documentType\": \"salary-certificate\"}','2026-11-26 23:12:31'),(253,34,'employee','account.logout','employee',34,NULL,'{}','2026-11-26 23:36:58'),(254,34,'employee','account.login','employee',34,NULL,'{}','2026-11-26 23:37:54'),(255,34,'employee','account.logout','employee',34,NULL,'{}','2026-11-26 23:45:24'),(256,33,'employee','account.login','employee',33,NULL,'{}','2026-11-26 23:45:56'),(257,33,'employee','account.logout','employee',33,NULL,'{}','2026-11-26 23:46:16'),(258,31,'employee','account.login','employee',31,NULL,'{}','2026-11-26 23:47:09'),(259,31,'employee','account.logout','employee',31,NULL,'{}','2026-11-26 23:47:32'),(260,32,'employee','account.login','employee',32,NULL,'{}','2026-11-27 15:23:25'),(261,32,'employee','career.job.create','career_job_posting',1,NULL,'{\"code\": \"SFS-JOB-2026-EA4C39\", \"title\": \"Telecaller / Customer Support Executive\", \"status\": \"Draft\"}','2026-11-27 15:27:11'),(262,32,'employee','career.job.update','career_job_posting',1,NULL,'{\"title\": \"Telecaller / Customer Support Executive\", \"status\": \"Pending Approval\"}','2026-11-27 15:29:58'),(263,11,'admin','account.login','admin',11,NULL,'{}','2026-11-27 15:30:30'),(264,11,'admin','career.job.approve','career_job_posting',1,NULL,'{\"title\": \"Telecaller / Customer Support Executive\"}','2026-11-27 15:31:30'),(265,11,'admin','account.logout','admin',11,NULL,'{}','2026-11-27 15:32:02'),(266,11,'admin','account.login','admin',11,NULL,'{}','2026-11-27 15:42:45'),(267,11,'admin','account.logout','admin',11,NULL,'{}','2026-11-27 15:45:51'),(268,32,'employee','career.application.stage','career_application',1,NULL,'{\"to\": \"HR Screening\", \"from\": \"Received\", \"note\": \"Profile matched\"}','2026-11-27 16:09:02'),(269,32,'employee','career.application.stage','career_application',1,NULL,'{\"to\": \"Shortlisted\", \"from\": \"HR Screening\", \"note\": \"\"}','2026-11-27 16:09:13'),(270,32,'employee','career.application.stage','career_application',1,NULL,'{\"to\": \"Interview\", \"from\": \"Shortlisted\", \"note\": \"\"}','2026-11-27 16:10:25'),(271,32,'employee','career.application.stage','career_application',2,NULL,'{\"to\": \"HR Screening\", \"from\": \"Received\", \"note\": \"screening in progress\"}','2026-11-27 16:32:16'),(272,32,'employee','career.application.stage','career_application',2,NULL,'{\"to\": \"Shortlisted\", \"from\": \"HR Screening\", \"note\": \"\"}','2026-11-27 16:36:50'),(273,32,'employee','career.application.stage','career_application',2,NULL,'{\"to\": \"Interview\", \"from\": \"Shortlisted\", \"note\": \"test\"}','2026-11-27 16:40:36'),(274,32,'employee','career.interview.save','career_interview',1,NULL,'{\"round\": \"Technical\", \"status\": \"Scheduled\", \"applicationId\": 2}','2026-11-27 16:59:29'),(275,32,'employee','career.application.stage','career_application',2,NULL,'{\"to\": \"Selection Decision\", \"from\": \"Interview\", \"note\": \"\"}','2026-11-27 17:09:34'),(276,32,'employee','career.application.stage','career_application',2,NULL,'{\"to\": \"Offer Management\", \"from\": \"Selection Decision\", \"note\": \"Offer  requested\"}','2026-11-27 17:28:23'),(277,32,'employee','account.logout','employee',32,NULL,'{}','2026-11-27 17:42:17'),(278,11,'admin','account.login','admin',11,NULL,'{}','2026-11-27 17:42:31'),(279,32,'employee','account.login','employee',32,NULL,'{}','2026-11-27 18:28:31'),(280,32,'employee','career.interview.save','career_interview',2,NULL,'{\"round\": \"Technical\", \"status\": \"Completed\", \"panelIds\": [34, 11], \"applicationId\": 1}','2026-11-27 18:34:19'),(281,32,'employee','career.application.stage','career_application',1,NULL,'{\"to\": \"Selection Decision\", \"from\": \"Interview\", \"note\": \"Interview rounds concluded; proceed to selection decision.\"}','2026-11-27 18:34:38'),(282,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',1,NULL,'{\"title\": \"Aadhaar card\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:39:56'),(283,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',2,NULL,'{\"title\": \"PAN card\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:40:03'),(284,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',3,NULL,'{\"title\": \"Passport\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:40:15'),(285,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',4,NULL,'{\"title\": \"Latest salary slips\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:40:21'),(286,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',5,NULL,'{\"title\": \"Previous employment / experience letter\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:40:30'),(287,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',6,NULL,'{\"title\": \"Degree / education certificates\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:40:33'),(288,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',7,NULL,'{\"title\": \"10th / 12th certificate\", \"mandatory\": true, \"applicationId\": 1}','2026-11-27 18:40:37'),(289,32,'employee','career.preoffer.document_request.email','career_application',1,NULL,'{\"documents\": [\"Aadhaar card\", \"PAN card\", \"Passport\", \"Latest salary slips\", \"Previous employment / experience letter\", \"Degree / education certificates\", \"10th / 12th certificate\"]}','2026-11-27 18:41:47'),(290,32,'employee','career.preoffer.document.upload','career_preoffer_document',1,NULL,'{\"title\": \"Aadhaar card\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 1}','2026-11-27 18:44:09'),(291,32,'employee','career.preoffer.document.upload','career_preoffer_document',2,NULL,'{\"title\": \"PAN card\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 2}','2026-11-27 18:44:15'),(292,32,'employee','career.preoffer.document.upload','career_preoffer_document',3,NULL,'{\"title\": \"Passport\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 3}','2026-11-27 18:44:20'),(293,32,'employee','career.preoffer.document.upload','career_preoffer_document',4,NULL,'{\"title\": \"Latest salary slips\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 4}','2026-11-27 18:44:25'),(294,32,'employee','career.preoffer.document.upload','career_preoffer_document',5,NULL,'{\"title\": \"Previous employment / experience letter\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 5}','2026-11-27 18:44:30'),(295,32,'employee','career.preoffer.document.upload','career_preoffer_document',6,NULL,'{\"title\": \"Degree / education certificates\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 6}','2026-11-27 18:44:35'),(296,32,'employee','career.preoffer.document.upload','career_preoffer_document',7,NULL,'{\"title\": \"10th / 12th certificate\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 1, \"requirementId\": 7}','2026-11-27 18:44:39'),(297,32,'employee','career.preoffer.document.review','career_preoffer_document',1,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:14'),(298,32,'employee','career.preoffer.document.review','career_preoffer_document',2,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:16'),(299,32,'employee','career.preoffer.document.review','career_preoffer_document',3,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:17'),(300,32,'employee','career.preoffer.document.review','career_preoffer_document',4,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:19'),(301,32,'employee','career.preoffer.document.review','career_preoffer_document',5,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:22'),(302,32,'employee','career.preoffer.document.review','career_preoffer_document',6,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:23'),(303,32,'employee','career.preoffer.document.review','career_preoffer_document',7,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 1}','2026-11-27 18:48:25'),(304,32,'employee','career.offer.approval.submit','career_offer_approval',1,NULL,'{\"fixedPay\": 240000, \"annualCtc\": 240000, \"monthlyCtc\": 12000, \"variablePay\": 0, \"applicationId\": 1}','2026-11-27 18:49:10'),(305,11,'admin','career.offer.approval.review','career_offer_approval',1,NULL,'{\"note\": \"approved\", \"decision\": \"Rejected\", \"annualCtc\": 240000, \"monthlyCtc\": 12000}','2026-11-27 18:49:29'),(306,32,'employee','career.offer.approval.submit','career_offer_approval',2,NULL,'{\"fixedPay\": 240000, \"annualCtc\": 360000, \"monthlyCtc\": 11999.81, \"variablePay\": 12000, \"applicationId\": 1}','2026-11-27 18:50:48'),(307,11,'admin','career.offer.approval.review','career_offer_approval',2,NULL,'{\"note\": \"\", \"decision\": \"Approved\", \"annualCtc\": 360000, \"monthlyCtc\": 11999.81}','2026-11-27 18:50:59'),(308,32,'employee','career.candidate_appointment_letter.issue','career_candidate_document',1,NULL,'{\"emailed\": true, \"reference\": \"HR-CAND-1-1795785687076\", \"applicationId\": 1}','2026-11-27 18:51:34'),(309,32,'employee','career.candidate_document.download','career_candidate_document',1,NULL,'{}','2026-11-27 18:51:37'),(310,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',8,NULL,'{\"title\": \"Aadhaar card\", \"mandatory\": true, \"applicationId\": 2}','2026-11-27 20:26:50'),(311,32,'employee','career.preoffer.requirement.add','career_preoffer_requirement',9,NULL,'{\"title\": \"PAN card\", \"mandatory\": true, \"applicationId\": 2}','2026-11-27 20:26:50'),(312,32,'employee','career.preoffer.document_request.email','career_application',2,NULL,'{\"documents\": [\"Aadhaar card\", \"PAN card\"]}','2026-11-27 20:27:05'),(313,32,'employee','career.preoffer.document.upload','career_preoffer_document',8,NULL,'{\"title\": \"Aadhaar card\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 2, \"requirementId\": 8}','2026-11-27 20:28:08'),(314,32,'employee','career.preoffer.document.upload','career_preoffer_document',9,NULL,'{\"title\": \"PAN card\", \"source\": \"HR Uploaded - Received via Email\", \"applicationId\": 2, \"requirementId\": 9}','2026-11-27 20:28:17'),(315,32,'employee','career.preoffer.document.review','career_preoffer_document',9,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 2}','2026-11-27 20:28:20'),(316,32,'employee','career.preoffer.document.review','career_preoffer_document',8,NULL,'{\"note\": \"Document checked and verified.\", \"status\": \"Verified\", \"applicationId\": 2}','2026-11-27 20:28:21'),(317,32,'employee','career.offer.approval.submit','career_offer_approval',3,NULL,'{\"fixedPay\": 240000, \"annualCtc\": 250000, \"monthlyCtc\": 20000, \"variablePay\": 10000, \"applicationId\": 2}','2026-11-27 20:28:49'),(318,11,'admin','career.offer.approval.review','career_offer_approval',3,NULL,'{\"note\": \"approved\", \"decision\": \"Approved\", \"annualCtc\": 250000, \"monthlyCtc\": 20000}','2026-11-27 20:29:05'),(319,32,'employee','career.candidate_appointment_letter.issue','career_candidate_document',2,NULL,'{\"emailed\": true, \"reference\": \"SFS/HR/OFFER/SFS-JA-2026-258D7145\", \"applicationId\": 2}','2026-11-27 20:57:41'),(320,32,'employee','career.candidate_document.download','career_candidate_document',2,NULL,'{}','2026-11-27 20:57:45');

-- Existing export data: `auth_sessions`
INSERT INTO `auth_sessions` VALUES ('456e69ff5dcedc71c59bce0d0b9402c664810ffa77b9dff79217f2c7aca5450c',11,'admin','2026-11-28 05:02:24','2026-11-27 17:42:31','2026-11-27 21:02:24'),('d962953f253a55041431e2f4bc96801cc10cd0934c42d6442ad4b9ce12fa5ec4',32,'employee','2026-11-26 07:33:36','2026-11-25 22:56:56','2026-11-25 23:33:36'),('eee11be9ce44a9ae7f0f10e6cef9bbf07d80e87879a2b6a18af23d712910050c',32,'employee','2026-11-28 07:54:27','2026-11-27 18:28:31','2026-11-27 23:54:27');

-- Existing export data: `career_application_history`
INSERT INTO `career_application_history` VALUES (1,1,NULL,'Received','Application submitted through careers website',NULL,'Candidate','2026-11-27 16:02:13'),(2,1,'Received','HR Screening','Profile matched',32,'Bhuvaneswari Gadde','2026-11-27 16:09:02'),(3,1,'HR Screening','Shortlisted',NULL,32,'Bhuvaneswari Gadde','2026-11-27 16:09:13'),(4,1,'Shortlisted','Interview',NULL,32,'Bhuvaneswari Gadde','2026-11-27 16:10:25'),(5,2,NULL,'Received','Application submitted through careers website',NULL,'Candidate','2026-11-27 16:28:26'),(6,2,'Received','HR Screening','screening in progress',32,'Bhuvaneswari Gadde','2026-11-27 16:32:16'),(7,2,'HR Screening','Shortlisted',NULL,32,'Bhuvaneswari Gadde','2026-11-27 16:36:50'),(8,2,'Shortlisted','Interview','test',32,'Bhuvaneswari Gadde','2026-11-27 16:40:36'),(9,2,NULL,'Interview','Technical: Scheduled — passed',32,'Bhuvaneswari Gadde','2026-11-27 16:59:29'),(10,2,'Interview','Selection Decision',NULL,32,'Bhuvaneswari Gadde','2026-11-27 17:09:34'),(11,2,'Selection Decision','Offer Management','Offer  requested',32,'Bhuvaneswari Gadde','2026-11-27 17:28:23'),(12,1,NULL,'Interview','Technical: Completed at 2026-11-27 18:33:00 · Panel: 2 member(s) — selected',32,'Bhuvaneswari Gadde','2026-11-27 18:34:19'),(13,1,'Interview','Selection Decision','Interview rounds concluded; proceed to selection decision.',32,'Bhuvaneswari Gadde','2026-11-27 18:34:38'),(14,1,'Selection Decision','Offer Management','MD approved proposed salary: annual CTC ₹3,60,000; monthly CTC ₹11,999.81.',11,'Shalini P','2026-11-27 18:50:59'),(15,2,'Offer Management','Offer Management','MD approved proposed salary: annual CTC ₹2,50,000; monthly CTC ₹20,000. approved',11,'Shalini P','2026-11-27 20:29:05');

-- Existing export data: `career_applications`
INSERT INTO `career_applications` VALUES (1,'SFS-JA-2026-5A1A784D',1,1,'Offer Management','Open','8758a2fc6152a5c04f7bc134c1daef40e50f53154e6f6502b69569dc024ab90a.pdf','salary-certificate-SFS001001.pdf','application/pdf',404326,'test',NULL,'Careers Website','2026-11-27 16:02:12','2026-11-27 18:50:59',NULL),(2,'SFS-JA-2026-258D7145',1,2,'Offer Management','Open','d769acd5a118495fd28dec7b896717e30f53497ad94301a0197a892c7c0fc7c7.pdf','appointment-letter-SFS001001.pdf','application/pdf',404552,'test',NULL,'Careers Website','2026-11-27 16:28:26','2026-11-27 20:29:05',NULL);

-- Existing export data: `career_candidate_documents`
INSERT INTO `career_candidate_documents` VALUES (1,1,'candidate-appointment-letter','Candidate Appointment / Offer Letter','appointment-SFS-JA-2026-5A1A784D.pdf','c693e228482ed27252ef3ad251096cd9c94055d8259b1416.pdf','application/pdf',403810,32,'2026-11-27','HR-CAND-1-1795785687076','2026-11-27 18:51:27'),(2,2,'candidate-appointment-letter','Candidate Appointment / Offer Letter','appointment-SFS-JA-2026-258D7145.pdf','6b2a5fe9ecf23903d3558252c5540807ee8c2b8b7f894bb7.pdf','application/pdf',483828,32,'2026-12-04','SFS/HR/OFFER/SFS-JA-2026-258D7145','2026-11-27 20:57:32');

-- Existing export data: `career_candidates`
INSERT INTO `career_candidates` VALUES (1,'SFS-CAN-MWYUDX9C-E4E3','Kushal Chouwdary','karthik.peddineni77@gmail.com','8886633102','Chittoor','0–2 years','c55cc887f9ee3277dac10a53478f23312978e9787747cb3634e6a096069c7f19','7859b6b4283982401556ca7e59f1a51a2391edbe11fb855ceaf3683d629aa3e5',0,'2026-11-27 16:02:12','2026-11-27 16:02:12','2026-11-27 16:02:12'),(2,'SFS-CAN-MWYVBNM0-D82B','Sonikha Chowdary','karthik.peddineni88@gmail.com','8886633109','Chittoor','0','d94a6dad2f6ba1390b8fdc2f1bc0361ab3e7513da33baab5cf111c31c8b0dcd3','253e334be5d90d0fbe8dca5755b1af262273c56a95e09d207d4880461dda3354',0,'2026-11-27 16:28:26','2026-11-27 16:28:26','2026-11-27 16:28:26');

-- Existing export data: `career_interview_panel_members`
INSERT INTO `career_interview_panel_members` VALUES (2,11,'2026-11-27 18:34:19'),(2,34,'2026-11-27 18:34:19');

-- Existing export data: `career_interviews`
INSERT INTO `career_interviews` VALUES (1,2,'Technical',NULL,33,'Completed','passed',5,32,'2026-11-27 16:59:29','2026-11-27 17:08:58'),(2,1,'Technical','2026-11-27 18:33:00',34,'Completed','selected',5,32,'2026-11-27 18:34:19','2026-11-27 18:34:19');

-- Existing export data: `career_job_postings`
INSERT INTO `career_job_postings` VALUES (1,'SFS-JOB-2026-EA4C39','Telecaller / Customer Support Executive','Operations','Chittoor','Full-time',0.0,2.0,1,'We are looking for a polite and energetic Telecaller to join our growing team at Sobhakrita Fintech Solutions. You will be the first point of contact for our customers, helping them understand our services and guiding them through their inquiries.\nWhat You Will Do:\n• Make outbound calls to potential customers and explain our products/services clearly.\n• Answer incoming customer calls and resolve basic questions politely.\n• Follow up with interested leads and schedule appointments or advisor calls.\n• Keep accurate records of customer details and call notes in our system.','• Good communication skills in English and [Local Language, e.g., Tamil / Telugu / Hindi].\n• Polite, patient, and confident speaking voice.\n• Basic computer knowledge (using Excel, CRM, or web forms).\n• Freshers or candidates with 0–2 years of telecalling/sales experience are welcome to apply.','240000',NULL,'Published','2026-11-27 15:25:00','2026-12-27 15:25:00',32,11,'2026-11-27 15:27:11','2026-11-27 15:31:30');

-- Existing export data: `career_offer_approvals`
INSERT INTO `career_offer_approvals` VALUES (1,1,240000.00,12000.00,240000.00,0.00,'approval requested','Rejected',32,'2026-11-27 18:49:10',11,'2026-11-27 18:49:29','approved'),(2,1,360000.00,11999.81,240000.00,12000.00,'approavl requested','Approved',32,'2026-11-27 18:50:48',11,'2026-11-27 18:50:59',NULL),(3,2,250000.00,20000.00,240000.00,10000.00,'Approval needed','Approved',32,'2026-11-27 20:28:49',11,'2026-11-27 20:29:05','approved');

-- Existing export data: `career_preoffer_documents`
INSERT INTO `career_preoffer_documents` VALUES (1,1,1,'Aadhaar card','sala_y-ce_tificate-SFS001001 (1).pdf','5ba33eaf2924ed9b5d9464c799838283d9435653a5a7e305.pdf','application/pdf',404326,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:14','2026-11-27 18:44:09'),(2,1,2,'PAN card','sala_y-ce_tificate-SFS001001 (1).pdf','2fb90dc9aedd09e067fbb9833a00181882b4e28266877fcb.pdf','application/pdf',404326,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:16','2026-11-27 18:44:15'),(3,1,3,'Passport','appoi_tme_t-lette_-SFS001001.pdf','4469a95e15b128c362bdcd4f7ba8e87484cc691b329e6a50.pdf','application/pdf',404552,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:17','2026-11-27 18:44:20'),(4,1,4,'Latest salary slips','appoi_tme_t-lette_-SFS001001.pdf','b92cb9de3f1bccbc9977df4f4ca995a482c59707cb6422b3.pdf','application/pdf',404552,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:19','2026-11-27 18:44:25'),(5,1,5,'Previous employment / experience letter','sala_y-ce_tificate-SFS001001 (1).pdf','56a12972f8368a2136086117443d1baee668f9158274fda5.pdf','application/pdf',404326,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:22','2026-11-27 18:44:30'),(6,1,6,'Degree / education certificates','appoi_tme_t-lette_-SFS001001.pdf','f9cc5756af0942d2e839a7968b0bb606194138d6a6bae1a4.pdf','application/pdf',404552,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:23','2026-11-27 18:44:35'),(7,1,7,'10th / 12th certificate','sala_y-ce_tificate-SFS001001 (1).pdf','e04306f11b523fb2c32be907d1233a2204b4ef290f5eac2f.pdf','application/pdf',404326,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 18:48:25','2026-11-27 18:44:39'),(8,2,8,'Aadhaar card','quick_offe__files_offe_lette__OFFRD_1604_8e5caee3-5b53-4b15-8ba2-c66982741532.pdf.pdf','3e40ca69a882a2aa00da5075667b6f3366b2a663d115b8a0.pdf','application/pdf',281112,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 20:28:21','2026-11-27 20:28:08'),(9,2,9,'PAN card','sala_y-ce_tificate-SFS001001 (1).pdf','a79c8156b7389458d860ce14e43795afb10fc67f4970f27f.pdf','application/pdf',404326,32,'HR Uploaded - Received via Email','Verified','Document checked and verified.',32,'2026-11-27 20:28:20','2026-11-27 20:28:17');

-- Existing export data: `career_preoffer_requirements`
INSERT INTO `career_preoffer_requirements` VALUES (1,1,'Aadhaar card',1,32,'2026-11-27 18:39:56'),(2,1,'PAN card',1,32,'2026-11-27 18:40:03'),(3,1,'Passport',1,32,'2026-11-27 18:40:15'),(4,1,'Latest salary slips',1,32,'2026-11-27 18:40:21'),(5,1,'Previous employment / experience letter',1,32,'2026-11-27 18:40:30'),(6,1,'Degree / education certificates',1,32,'2026-11-27 18:40:33'),(7,1,'10th / 12th certificate',1,32,'2026-11-27 18:40:37'),(8,2,'Aadhaar card',1,32,'2026-11-27 20:26:50'),(9,2,'PAN card',1,32,'2026-11-27 20:26:50');

-- Existing export data: `employee_code_sequences`
INSERT INTO `employee_code_sequences` VALUES (1,1,'2026-11-26 22:52:28');

-- Existing export data: `employee_compensation_history`
INSERT INTO `employee_compensation_history` VALUES (1,34,240000.00,20000.00,'2026-11-26','Initial approved compensation',32,'2026-11-26 23:03:59');

-- Existing export data: `employee_hr_documents`
INSERT INTO `employee_hr_documents` VALUES (1,34,'Appointment Letter','Appointment Letter','appointment-letter-SFS001001.pdf','d05d4f247f30fea0af97cde08d6d299b839ee501ecbe77a7.pdf','application/pdf',403485,32,'2026-11-26 23:05:19');

-- Existing export data: `employee_notifications`
INSERT INTO `employee_notifications` VALUES (28,11,NULL,NULL,'employee.onboarding.approval_requested','New employee onboarding for Chennakesavulu Peddineni requires your approval.',0,'2026-11-26 22:52:29'),(29,34,NULL,NULL,'employee.onboarding.approved','Congratulations! Your onboarding has been approved. Human Resources will contact you with your appointment letter and joining instructions.',0,'2026-11-26 23:03:59'),(30,11,NULL,NULL,'career.offer.approval_requested','Offer approval required for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D · Job ID undefined. Proposed annual CTC: ₹2,40,000; monthly CTC: ₹12,000.',0,'2026-11-27 18:49:10'),(31,32,NULL,NULL,'career.offer.approval_decided','Managing Director rejected the offer for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D. Please review the MD note and revise the proposal. approved',0,'2026-11-27 18:49:29'),(32,11,NULL,NULL,'career.offer.approval_requested','Offer approval required for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D · Job ID undefined. Proposed annual CTC: ₹3,60,000; monthly CTC: ₹11,999.81.',0,'2026-11-27 18:50:48'),(33,32,NULL,NULL,'career.offer.approval_decided','Managing Director approved the offer for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D. HR may now send the approved offer to the candidate. ',0,'2026-11-27 18:50:59'),(34,11,NULL,NULL,'career.offer.approval_requested','Offer approval required for Sonikha Chowdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-258D7145 · Job ID undefined. Proposed annual CTC: ₹2,50,000; monthly CTC: ₹20,000.',0,'2026-11-27 20:28:49'),(35,32,NULL,NULL,'career.offer.approval_decided','Managing Director approved the offer for Sonikha Chowdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-258D7145. HR may now send the approved offer to the candidate. approved',0,'2026-11-27 20:29:05');

-- Existing export data: `employee_onboarding_approvals`
INSERT INTO `employee_onboarding_approvals` VALUES (1,34,32,'Approved','Approved employee onboarding',240000.00,20000.00,11,'2026-11-26 23:03:59','approved','2026-11-26 23:05:25','2026-11-26 22:52:29','2026-11-26 23:05:25');

-- Existing export data: `employees`
INSERT INTO `employees` VALUES (11,'Shalini P','Shalini','P','shalini.peddineni@gmail.com','8886633119','scrypt$249466c4693966a0936afa15abf1683c$d019ebd5dd850375de80c30b49a300a3de350cc25835f6895d4051d3e9d7d1946e9457d744dea137117d23ecc99a1a38d4c65d98862fc35abc721f66edcec6a9','admin',1,0,'2026-11-24 18:50:51','2026-11-27 17:42:31','2026-11-27 17:42:31','Leadership','Managing Director',NULL,'SFS000001','Full-time','2026-11-24',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Managing Director',NULL,NULL,'Active',NULL),(31,'Somasekhar Anugunti','Somasekhar','Anugunti','somasekhar.anigunti@sobhakrita.com','8886633118','scrypt$249466c4693966a0936afa15abf1683c$d019ebd5dd850375de80c30b49a300a3de350cc25835f6895d4051d3e9d7d1946e9457d744dea137117d23ecc99a1a38d4c65d98862fc35abc721f66edcec6a9','employee',1,0,'2026-11-25 18:28:33','2026-11-26 23:47:09','2026-11-26 23:47:09','Leadership','Regional Manager',11,'SFS000002','Full-time','2026-11-25',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Regional Manager',5,NULL,'Active',NULL),(32,'Bhuvaneswari Gadde','Bhuvaneswari','Gadde','bhuvana.peddineni@gmail.com','7731932437','scrypt$249466c4693966a0936afa15abf1683c$d019ebd5dd850375de80c30b49a300a3de350cc25835f6895d4051d3e9d7d1946e9457d744dea137117d23ecc99a1a38d4c65d98862fc35abc721f66edcec6a9','employee',1,0,'2026-11-25 18:30:24','2026-11-27 18:28:31','2026-11-27 18:28:31','Human Resources','HR',11,'SFS000003','Full-time','2026-11-25',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'HR',NULL,NULL,'Active',NULL),(33,'Karthik Peddineni','Karthik','Peddineni','karthik.peddineni@gmail.com','9620961437','scrypt$249466c4693966a0936afa15abf1683c$d019ebd5dd850375de80c30b49a300a3de350cc25835f6895d4051d3e9d7d1946e9457d744dea137117d23ecc99a1a38d4c65d98862fc35abc721f66edcec6a9','employee',1,0,'2026-11-25 18:32:49','2026-11-26 23:45:56','2026-11-26 23:45:56','Leadership','Branch Manager',11,'SFS000004','Full-time','2026-11-25',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Branch Manager',5,5,'Active',NULL),(34,'Chennakesavulu Peddineni','Chennakesavulu','Peddineni','chennakesavulu.peddineni@sobhakrita.com','9962073986','scrypt$249466c4693966a0936afa15abf1683c$d019ebd5dd850375de80c30b49a300a3de350cc25835f6895d4051d3e9d7d1946e9457d744dea137117d23ecc99a1a38d4c65d98862fc35abc721f66edcec6a9','employee',1,0,'2026-11-26 22:52:29','2026-11-26 23:37:54','2026-11-26 23:37:54','Finance','Employee',33,'SFS001001','Full-time','2026-11-26',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Employee',5,5,'Active','2026-11-26');

-- Existing export data: `lenders`
INSERT INTO `lenders` VALUES (2,'Piramal Finanace','PIR12345',1,'2026-11-25 17:59:04','2026-11-25 17:59:04');

-- Existing export data: `notification_delivery_events`
INSERT INTO `notification_delivery_events` VALUES (15,15,'provider_accepted','<3c95e56a-d916-06a6-0e5f-6b1626f8fc36@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-25 18:46:47'),(16,16,'provider_accepted','<61c7defd-f435-3d47-3526-5491e4233edb@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-25 21:05:20'),(17,17,'provider_accepted','<753d3a83-53bd-02cb-8a5b-c3b463af3d2f@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-25 21:08:20'),(18,18,'provider_accepted','<5bca1a1e-8c83-91b7-86db-b1149077413f@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-26 22:52:40'),(19,19,'provider_accepted','<70ae61c7-8cbf-dc43-45b8-1e59be517f88@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-26 23:04:13'),(20,20,'provider_accepted','<24752d3d-77a0-b6ab-e365-58db0475e563@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-27 18:49:20'),(21,21,'provider_accepted','<0e72fa6b-4abe-75db-186f-0627d8ae55a1@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-27 18:49:49'),(22,22,'provider_accepted','<3aa50cc7-5c40-72fd-7975-877cdf5d2c0a@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-27 18:51:06'),(23,23,'provider_accepted','<8ac8ddb2-6715-9e0b-2d4f-c5ceb5a46f76@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-27 18:51:20'),(24,24,'provider_accepted','<32df40b6-8a9f-27b3-41e4-f8717bfa3f70@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-27 20:29:04'),(25,25,'provider_accepted','<a81d28f7-329e-a22b-f8ae-3ef0532d1c8d@sobhakrita.com>','{\"provider\": \"smtp\"}','2026-11-27 20:29:19');

-- Existing export data: `notification_outbox`
INSERT INTO `notification_outbox` VALUES (15,31,'employee','security.password_changed','email','somasekhar.anigunti@sobhakrita.com','Your Sobhakrita password was changed','Your Sobhakrita portal password was changed. If you did not make this change, contact support immediately.',NULL,NULL,'sent',0,'2026-11-25 18:46:41','2026-11-25 18:46:47',NULL,'2026-11-25 18:46:41','2026-11-25 18:46:47'),(16,33,'employee','security.password_changed','email','karthik.peddineni@gmail.com','Your Sobhakrita password was changed','Your Sobhakrita portal password was changed. If you did not make this change, contact support immediately.',NULL,NULL,'sent',0,'2026-11-25 21:05:11','2026-11-25 21:05:20',NULL,'2026-11-25 21:05:11','2026-11-25 21:05:20'),(17,32,'employee','security.password_changed','email','bhuvana.peddineni@gmail.com','Your Sobhakrita password was changed','Your Sobhakrita portal password was changed. If you did not make this change, contact support immediately.',NULL,NULL,'sent',0,'2026-11-25 21:08:10','2026-11-25 21:08:20',NULL,'2026-11-25 21:08:10','2026-11-25 21:08:20'),(18,11,'admin','employee.onboarding.approval_requested','email','shalini.peddineni@gmail.com','Sobhakrita update: employee onboarding approval requested','Sobhakrita update: New employee onboarding for Chennakesavulu Peddineni requires your approval.. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-26 22:52:29','2026-11-26 22:52:40',NULL,'2026-11-26 22:52:29','2026-11-26 22:52:40'),(19,34,'employee','employee.onboarding.approved','email','chennakesavulu.peddineni@sobhakrita.com','Sobhakrita update: employee onboarding approved','Sobhakrita update: Congratulations! Your onboarding has been approved. Human Resources will contact you with your appointment letter and joining instructions.. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-26 23:03:59','2026-11-26 23:04:13',NULL,'2026-11-26 23:03:59','2026-11-26 23:04:13'),(20,11,'admin','career.offer.approval_requested','email','shalini.peddineni@gmail.com','Sobhakrita update: career offer approval requested','Sobhakrita update: Offer approval required for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D · Job ID undefined. Proposed annual CTC: ₹2,40,000; monthly CTC: ₹12,000.. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-27 18:49:10','2026-11-27 18:49:20',NULL,'2026-11-27 18:49:10','2026-11-27 18:49:20'),(21,32,'employee','career.offer.approval_decided','email','bhuvana.peddineni@gmail.com','Sobhakrita update: career offer approval decided','Sobhakrita update: Managing Director rejected the offer for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D. Please review the MD note and revise the proposal. approved. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-27 18:49:29','2026-11-27 18:49:49',NULL,'2026-11-27 18:49:29','2026-11-27 18:49:49'),(22,11,'admin','career.offer.approval_requested','email','shalini.peddineni@gmail.com','Sobhakrita update: career offer approval requested','Sobhakrita update: Offer approval required for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D · Job ID undefined. Proposed annual CTC: ₹3,60,000; monthly CTC: ₹11,999.81.. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-27 18:50:48','2026-11-27 18:51:06',NULL,'2026-11-27 18:50:48','2026-11-27 18:51:06'),(23,32,'employee','career.offer.approval_decided','email','bhuvana.peddineni@gmail.com','Sobhakrita update: career offer approval decided','Sobhakrita update: Managing Director approved the offer for Kushal Chouwdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-5A1A784D. HR may now send the approved offer to the candidate. . Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-27 18:50:59','2026-11-27 18:51:20',NULL,'2026-11-27 18:50:59','2026-11-27 18:51:20'),(24,11,'admin','career.offer.approval_requested','email','shalini.peddineni@gmail.com','Sobhakrita update: career offer approval requested','Sobhakrita update: Offer approval required for Sonikha Chowdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-258D7145 · Job ID undefined. Proposed annual CTC: ₹2,50,000; monthly CTC: ₹20,000.. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-27 20:28:49','2026-11-27 20:29:04',NULL,'2026-11-27 20:28:49','2026-11-27 20:29:04'),(25,32,'employee','career.offer.approval_decided','email','bhuvana.peddineni@gmail.com','Sobhakrita update: career offer approval decided','Sobhakrita update: Managing Director approved the offer for Sonikha Chowdary · Telecaller / Customer Support Executive · Application SFS-JA-2026-258D7145. HR may now send the approved offer to the candidate. approved. Please sign in to your Sobhakrita portal for details.',NULL,NULL,'sent',0,'2026-11-27 20:29:05','2026-11-27 20:29:19',NULL,'2026-11-27 20:29:05','2026-11-27 20:29:19');

-- Existing export data: `organization_audit_log`
INSERT INTO `organization_audit_log` VALUES (3,32,34,'employee.created.pending_approval',NULL,'{\"team\": \"Finance\", \"email\": \"chennakesavulu.peddineni@sobhakrita.com\", \"branchId\": 5, \"jobTitle\": \"Employee\", \"lastName\": \"Peddineni\", \"regionId\": 5, \"firstName\": \"Chennakesavulu\", \"managerId\": 33, \"designation\": \"Employee\", \"employeeCode\": \"SFS001001\"}','Approved employee onboarding','2026-11-26 22:52:29'),(4,11,34,'employee.onboarding.approved',NULL,'{\"decision\": \"Approved\", \"approvalId\": 1}','approved','2026-11-26 23:03:59');

-- Existing export data: `organization_branches`
INSERT INTO `organization_branches` VALUES (5,5,'Chittoor','SFSCTR001',33,'#20-90B/1, Naidu Buildings , Behind Dominos, Mittoor, Chittoor, Andhra Pradesh – 517001, India',1,'2026-11-25 18:26:55',1);

-- Existing export data: `organization_regions`
INSERT INTO `organization_regions` VALUES (5,'Chittoor',31,1,'2026-11-25 18:25:06');

-- Existing export data: `password_reset_delivery_events`
INSERT INTO `password_reset_delivery_events` VALUES (4,33,'employee','email','00dfb4e63cfab5d8c06ce5609070438112bf14dfaa7cf6f445f09efde155b4c0','2026-11-27 14:06:34');

-- Existing export data: `password_reset_otps`
INSERT INTO `password_reset_otps` VALUES (4,'00dfb4e63cfab5d8c06ce5609070438112bf14dfaa7cf6f445f09efde155b4c0',33,'employee','00f87f15af2b79b0266784428493919a4bdd35b2915aacf2dc1e1491281db6c3','email',NULL,'2026-11-27 14:11:34',0,5,0,'2026-11-27 14:06:34',NULL,NULL,NULL,NULL,'eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3','2026-11-27 14:06:34','2026-11-27 14:06:34');

-- ---------------------------------------------------------------------------
-- 3. Application reference/master data from the original install script.
-- No organization IDs or employee records are seeded here.
-- ---------------------------------------------------------------------------
-- Master/reference defaults copied from the application's own install SQL.
-- INSERT IGNORE keeps administrator-customized values intact on a rerun.
INSERT IGNORE INTO `leave_policies`
  (`leave_type`,`annual_days`,`prorate_by_joining_date`,`is_active`,`sort_order`) VALUES
  ('Casual Leave',12,1,1,0),
  ('Sick Leave',12,1,1,1),
  ('Earned Leave',15,1,1,2),
  ('Unpaid Leave',NULL,0,1,3);

INSERT IGNORE INTO `holidays` (`holiday_date`,`holiday_name`) VALUES
  ('2026-01-26','Republic Day'),
  ('2026-05-01','May Day'),
  ('2026-08-15','Independence Day'),
  ('2026-10-02','Gandhi Jayanti'),
  ('2026-12-25','Christmas');

INSERT IGNORE INTO `lead_sla_policies`
  (`status_name`,`target_hours`,`escalation_hours`,`is_active`) VALUES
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


-- ---------------------------------------------------------------------------
-- 4. Required structural migration operations.
-- The export already contains the final schema; no DROP/ALTER/backfill is
-- needed for a clean install. This is not an in-place upgrade script.
--
-- 5. Foreign keys (all 95 relationships retained from the supplied export).
-- Enable checks before adding them so MySQL validates imported references.
-- ---------------------------------------------------------------------------
SET FOREIGN_KEY_CHECKS = 1;
ALTER TABLE `application_assignment_history` ADD CONSTRAINT `fk_assignment_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `application_assignment_history` ADD CONSTRAINT `fk_assignment_new` FOREIGN KEY (`new_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `application_assignment_history` ADD CONSTRAINT `fk_assignment_previous` FOREIGN KEY (`previous_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `application_history` ADD CONSTRAINT `fk_hist_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `applications` ADD CONSTRAINT `fk_app_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT;
ALTER TABLE `applications` ADD CONSTRAINT `fk_app_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `applications` ADD CONSTRAINT `fk_app_lender` FOREIGN KEY (`lender_id`) REFERENCES `lenders` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_application_history` ADD CONSTRAINT `fk_career_history_actor` FOREIGN KEY (`actor_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_application_history` ADD CONSTRAINT `fk_career_history_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_applications` ADD CONSTRAINT `fk_career_application_candidate` FOREIGN KEY (`candidate_id`) REFERENCES `career_candidates` (`id`);
ALTER TABLE `career_applications` ADD CONSTRAINT `fk_career_application_job` FOREIGN KEY (`job_id`) REFERENCES `career_job_postings` (`id`);
ALTER TABLE `career_candidate_documents` ADD CONSTRAINT `fk_candidate_documents_application` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_candidate_documents` ADD CONSTRAINT `fk_candidate_documents_issuer` FOREIGN KEY (`issued_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_candidate_workflow` ADD CONSTRAINT `fk_career_candidate_updater` FOREIGN KEY (`updated_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_interview_panel_members` ADD CONSTRAINT `fk_career_interview_panel_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `career_interview_panel_members` ADD CONSTRAINT `fk_career_interview_panel_round` FOREIGN KEY (`interview_id`) REFERENCES `career_interviews` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_interviews` ADD CONSTRAINT `fk_career_interview_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_interviews` ADD CONSTRAINT `fk_career_interview_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_interviews` ADD CONSTRAINT `fk_career_interview_interviewer` FOREIGN KEY (`interviewer_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_job_postings` ADD CONSTRAINT `fk_career_job_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_job_postings` ADD CONSTRAINT `fk_career_job_manager` FOREIGN KEY (`hiring_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_job_postings` ADD CONSTRAINT `fk_career_job_updater` FOREIGN KEY (`updated_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_offer_approvals` ADD CONSTRAINT `fk_offer_approval_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_offer_approvals` ADD CONSTRAINT `fk_offer_approval_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_offer_approvals` ADD CONSTRAINT `fk_offer_approval_submitter` FOREIGN KEY (`submitted_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_openings` ADD CONSTRAINT `fk_career_opening_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_requirement` FOREIGN KEY (`requirement_id`) REFERENCES `career_preoffer_requirements` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `employees` (`id`);
ALTER TABLE `career_preoffer_documents` ADD CONSTRAINT `fk_preoffer_doc_verifier` FOREIGN KEY (`verified_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `career_preoffer_requirements` ADD CONSTRAINT `fk_preoffer_req_app` FOREIGN KEY (`application_id`) REFERENCES `career_applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `career_preoffer_requirements` ADD CONSTRAINT `fk_preoffer_req_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`);
ALTER TABLE `chat_messages` ADD CONSTRAINT `fk_chatmsg_session` FOREIGN KEY (`session_id`) REFERENCES `chat_sessions` (`id`) ON DELETE CASCADE;
ALTER TABLE `chat_sessions` ADD CONSTRAINT `fk_chat_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE;
ALTER TABLE `chat_sessions` ADD CONSTRAINT `fk_chat_query` FOREIGN KEY (`query_id`) REFERENCES `queries` (`id`) ON DELETE SET NULL;
ALTER TABLE `document_requests` ADD CONSTRAINT `fk_docreq_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `documents` ADD CONSTRAINT `fk_document_request` FOREIGN KEY (`request_id`) REFERENCES `document_requests` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_compensation_history` ADD CONSTRAINT `fk_employee_comp_history_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_compensation_history` ADD CONSTRAINT `fk_employee_comp_history_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_document_requests` ADD CONSTRAINT `fk_employee_document_request_document` FOREIGN KEY (`fulfilled_document_id`) REFERENCES `employee_hr_documents` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_document_requests` ADD CONSTRAINT `fk_employee_document_request_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_document_requests` ADD CONSTRAINT `fk_employee_document_request_fulfiller` FOREIGN KEY (`fulfilled_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_cancel_reviewer` FOREIGN KEY (`cancellation_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_manager` FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_exit_requests` ADD CONSTRAINT `fk_exit_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_hr_documents` ADD CONSTRAINT `fk_employee_hr_doc_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_hr_documents` ADD CONSTRAINT `fk_employee_hr_doc_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_notifications` ADD CONSTRAINT `fk_notifications_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_notifications` ADD CONSTRAINT `fk_notifications_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_notifications` ADD CONSTRAINT `fk_notifications_query` FOREIGN KEY (`query_id`) REFERENCES `queries` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_onboarding_approvals` ADD CONSTRAINT `fk_employee_onboarding_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_onboarding_approvals` ADD CONSTRAINT `fk_employee_onboarding_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_onboarding_approvals` ADD CONSTRAINT `fk_employee_onboarding_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_payouts` ADD CONSTRAINT `fk_payouts_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_branch` FOREIGN KEY (`branch_id`) REFERENCES `organization_branches` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_hr_reviewer` FOREIGN KEY (`hr_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_md_reviewer` FOREIGN KEY (`md_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_region` FOREIGN KEY (`region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_regional_manager` FOREIGN KEY (`regional_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_regional_reviewer` FOREIGN KEY (`regional_reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employee_promotion_requests` ADD CONSTRAINT `fk_promotion_requester` FOREIGN KEY (`requested_by`) REFERENCES `employees` (`id`) ON DELETE RESTRICT;
ALTER TABLE `employees` ADD CONSTRAINT `fk_employee_manager` FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `employees` ADD CONSTRAINT `fk_employee_org_branch` FOREIGN KEY (`branch_id`) REFERENCES `organization_branches` (`id`) ON DELETE SET NULL;
ALTER TABLE `employees` ADD CONSTRAINT `fk_employee_org_region` FOREIGN KEY (`region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_branch` FOREIGN KEY (`target_branch_id`) REFERENCES `organization_branches` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_created_by` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_last_employee` FOREIGN KEY (`last_assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_allocation_rules` ADD CONSTRAINT `fk_lead_allocation_region` FOREIGN KEY (`target_region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_followups` ADD CONSTRAINT `fk_lead_followup_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_followups` ADD CONSTRAINT `fk_lead_followup_created_by` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_followups` ADD CONSTRAINT `fk_lead_followup_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_management_alerts` ADD CONSTRAINT `fk_lead_alert_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_management_alerts` ADD CONSTRAINT `fk_lead_alert_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_management_followups` ADD CONSTRAINT `fk_lmf_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_management_followups` ADD CONSTRAINT `fk_lmf_creator` FOREIGN KEY (`created_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `lead_management_followups` ADD CONSTRAINT `fk_lmf_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_report_subscriptions` ADD CONSTRAINT `fk_lead_report_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `lead_sla_policies` ADD CONSTRAINT `fk_lead_sla_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `leave_requests` ADD CONSTRAINT `fk_leave_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE;
ALTER TABLE `leave_requests` ADD CONSTRAINT `fk_leave_manager` FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `leave_requests` ADD CONSTRAINT `fk_leave_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `notification_delivery_events` ADD CONSTRAINT `fk_delivery_outbox` FOREIGN KEY (`outbox_id`) REFERENCES `notification_outbox` (`id`) ON DELETE CASCADE;
ALTER TABLE `notifications` ADD CONSTRAINT `fk_notif_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_audit_log` ADD CONSTRAINT `fk_org_audit_actor` FOREIGN KEY (`actor_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_audit_log` ADD CONSTRAINT `fk_org_audit_target` FOREIGN KEY (`target_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_branches` ADD CONSTRAINT `fk_org_branch_manager` FOREIGN KEY (`branch_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_branches` ADD CONSTRAINT `fk_org_branch_region` FOREIGN KEY (`region_id`) REFERENCES `organization_regions` (`id`) ON DELETE SET NULL;
ALTER TABLE `organization_regions` ADD CONSTRAINT `fk_org_region_manager` FOREIGN KEY (`regional_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `performance_targets` ADD CONSTRAINT `fk_performance_target_set_by` FOREIGN KEY (`set_by`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `queries` ADD CONSTRAINT `fk_query_app` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL;
ALTER TABLE `queries` ADD CONSTRAINT `fk_query_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE;
ALTER TABLE `queries` ADD CONSTRAINT `fk_query_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL;
ALTER TABLE `query_messages` ADD CONSTRAINT `fk_qmsg_query` FOREIGN KEY (`query_id`) REFERENCES `queries` (`id`) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- 6. Final read-only validation queries.
-- These SELECT/SHOW statements do not modify application data.
-- ---------------------------------------------------------------------------
SHOW TABLES;

SELECT COUNT(*) AS application_table_count
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_type = 'BASE TABLE'
  AND table_name IN (
    'account_reference_details','application_assignment_history','application_history',
    'applications','audit_logs','auth_sessions','career_application_history',
    'career_applications','career_candidate_documents','career_candidate_workflow',
    'career_candidates','career_interview_panel_members','career_interviews',
    'career_job_postings','career_offer_approvals','career_openings',
    'career_preoffer_documents','career_preoffer_requirements','chat_messages',
    'chat_sessions','customers','document_requests','documents','employee_code_sequences',
    'employee_compensation_history','employee_document_requests','employee_exit_requests',
    'employee_hr_documents','employee_notifications','employee_onboarding_approvals',
    'employee_payouts','employee_promotion_requests','employees','holidays',
    'lead_allocation_rules','lead_followups','lead_management_alerts',
    'lead_management_followups','lead_management_report_runs',
    'lead_management_report_schedules','lead_report_subscriptions','lead_sla_policies',
    'leave_policies','leave_requests','lenders','login_security_attempts',
    'notification_delivery_events','notification_outbox','notification_preferences',
    'notifications','organization_audit_log','organization_branches','organization_regions',
    'password_reset_delivery_events','password_reset_otps','performance_targets',
    'queries','query_messages','website_submissions'
  );

SELECT 'employees' AS table_name, COUNT(*) AS row_count FROM employees
UNION ALL SELECT 'lenders', COUNT(*) FROM lenders
UNION ALL SELECT 'organization_regions', COUNT(*) FROM organization_regions
UNION ALL SELECT 'organization_branches', COUNT(*) FROM organization_branches
UNION ALL SELECT 'career_candidates', COUNT(*) FROM career_candidates
UNION ALL SELECT 'career_applications', COUNT(*) FROM career_applications
UNION ALL SELECT 'career_job_postings', COUNT(*) FROM career_job_postings
UNION ALL SELECT 'audit_logs', COUNT(*) FROM audit_logs;

SELECT leave_type, annual_days, is_active FROM leave_policies ORDER BY sort_order, leave_type;
SELECT status_name, target_hours, escalation_hours, is_active FROM lead_sla_policies ORDER BY status_name;
SELECT holiday_date, holiday_name FROM holidays ORDER BY holiday_date;

SELECT TABLE_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

SELECT CONSTRAINT_NAME, CHECK_CLAUSE
FROM information_schema.CHECK_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = DATABASE()
ORDER BY CONSTRAINT_NAME;

-- Read-only orphan validation for all 95 single-column foreign keys.
-- Each orphan_count must be 0. Any nonzero result identifies a child reference
-- that has no matching parent record and must be reconciled before go-live.
SELECT 'fk_assignment_app' AS constraint_name, COUNT(*) AS orphan_count FROM `application_assignment_history` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_assignment_new' AS constraint_name, COUNT(*) AS orphan_count FROM `application_assignment_history` c LEFT JOIN `employees` p ON c.`new_employee_id` = p.`id` WHERE c.`new_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_assignment_previous' AS constraint_name, COUNT(*) AS orphan_count FROM `application_assignment_history` c LEFT JOIN `employees` p ON c.`previous_employee_id` = p.`id` WHERE c.`previous_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_hist_app' AS constraint_name, COUNT(*) AS orphan_count FROM `application_history` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_app_customer' AS constraint_name, COUNT(*) AS orphan_count FROM `applications` c LEFT JOIN `customers` p ON c.`customer_id` = p.`id` WHERE c.`customer_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_app_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `applications` c LEFT JOIN `employees` p ON c.`assigned_employee_id` = p.`id` WHERE c.`assigned_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_app_lender' AS constraint_name, COUNT(*) AS orphan_count FROM `applications` c LEFT JOIN `lenders` p ON c.`lender_id` = p.`id` WHERE c.`lender_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_history_actor' AS constraint_name, COUNT(*) AS orphan_count FROM `career_application_history` c LEFT JOIN `employees` p ON c.`actor_employee_id` = p.`id` WHERE c.`actor_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_history_app' AS constraint_name, COUNT(*) AS orphan_count FROM `career_application_history` c LEFT JOIN `career_applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_application_candidate' AS constraint_name, COUNT(*) AS orphan_count FROM `career_applications` c LEFT JOIN `career_candidates` p ON c.`candidate_id` = p.`id` WHERE c.`candidate_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_application_job' AS constraint_name, COUNT(*) AS orphan_count FROM `career_applications` c LEFT JOIN `career_job_postings` p ON c.`job_id` = p.`id` WHERE c.`job_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_candidate_documents_application' AS constraint_name, COUNT(*) AS orphan_count FROM `career_candidate_documents` c LEFT JOIN `career_applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_candidate_documents_issuer' AS constraint_name, COUNT(*) AS orphan_count FROM `career_candidate_documents` c LEFT JOIN `employees` p ON c.`issued_by` = p.`id` WHERE c.`issued_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_candidate_updater' AS constraint_name, COUNT(*) AS orphan_count FROM `career_candidate_workflow` c LEFT JOIN `employees` p ON c.`updated_by` = p.`id` WHERE c.`updated_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_interview_panel_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `career_interview_panel_members` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_interview_panel_round' AS constraint_name, COUNT(*) AS orphan_count FROM `career_interview_panel_members` c LEFT JOIN `career_interviews` p ON c.`interview_id` = p.`id` WHERE c.`interview_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_interview_app' AS constraint_name, COUNT(*) AS orphan_count FROM `career_interviews` c LEFT JOIN `career_applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_interview_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `career_interviews` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_interview_interviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `career_interviews` c LEFT JOIN `employees` p ON c.`interviewer_employee_id` = p.`id` WHERE c.`interviewer_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_job_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `career_job_postings` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_job_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `career_job_postings` c LEFT JOIN `employees` p ON c.`hiring_manager_id` = p.`id` WHERE c.`hiring_manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_job_updater' AS constraint_name, COUNT(*) AS orphan_count FROM `career_job_postings` c LEFT JOIN `employees` p ON c.`updated_by` = p.`id` WHERE c.`updated_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_offer_approval_app' AS constraint_name, COUNT(*) AS orphan_count FROM `career_offer_approvals` c LEFT JOIN `career_applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_offer_approval_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `career_offer_approvals` c LEFT JOIN `employees` p ON c.`reviewed_by` = p.`id` WHERE c.`reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_offer_approval_submitter' AS constraint_name, COUNT(*) AS orphan_count FROM `career_offer_approvals` c LEFT JOIN `employees` p ON c.`submitted_by` = p.`id` WHERE c.`submitted_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_career_opening_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `career_openings` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_preoffer_doc_app' AS constraint_name, COUNT(*) AS orphan_count FROM `career_preoffer_documents` c LEFT JOIN `career_applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_preoffer_doc_requirement' AS constraint_name, COUNT(*) AS orphan_count FROM `career_preoffer_documents` c LEFT JOIN `career_preoffer_requirements` p ON c.`requirement_id` = p.`id` WHERE c.`requirement_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_preoffer_doc_uploader' AS constraint_name, COUNT(*) AS orphan_count FROM `career_preoffer_documents` c LEFT JOIN `employees` p ON c.`uploaded_by` = p.`id` WHERE c.`uploaded_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_preoffer_doc_verifier' AS constraint_name, COUNT(*) AS orphan_count FROM `career_preoffer_documents` c LEFT JOIN `employees` p ON c.`verified_by` = p.`id` WHERE c.`verified_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_preoffer_req_app' AS constraint_name, COUNT(*) AS orphan_count FROM `career_preoffer_requirements` c LEFT JOIN `career_applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_preoffer_req_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `career_preoffer_requirements` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_chatmsg_session' AS constraint_name, COUNT(*) AS orphan_count FROM `chat_messages` c LEFT JOIN `chat_sessions` p ON c.`session_id` = p.`id` WHERE c.`session_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_chat_customer' AS constraint_name, COUNT(*) AS orphan_count FROM `chat_sessions` c LEFT JOIN `customers` p ON c.`customer_id` = p.`id` WHERE c.`customer_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_chat_query' AS constraint_name, COUNT(*) AS orphan_count FROM `chat_sessions` c LEFT JOIN `queries` p ON c.`query_id` = p.`id` WHERE c.`query_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_docreq_app' AS constraint_name, COUNT(*) AS orphan_count FROM `document_requests` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_document_request' AS constraint_name, COUNT(*) AS orphan_count FROM `documents` c LEFT JOIN `document_requests` p ON c.`request_id` = p.`id` WHERE c.`request_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_comp_history_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_compensation_history` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_comp_history_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_compensation_history` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_document_request_document' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_document_requests` c LEFT JOIN `employee_hr_documents` p ON c.`fulfilled_document_id` = p.`id` WHERE c.`fulfilled_document_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_document_request_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_document_requests` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_document_request_fulfiller' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_document_requests` c LEFT JOIN `employees` p ON c.`fulfilled_by` = p.`id` WHERE c.`fulfilled_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_exit_cancel_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_exit_requests` c LEFT JOIN `employees` p ON c.`cancellation_reviewed_by` = p.`id` WHERE c.`cancellation_reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_exit_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_exit_requests` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_exit_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_exit_requests` c LEFT JOIN `employees` p ON c.`manager_id` = p.`id` WHERE c.`manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_exit_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_exit_requests` c LEFT JOIN `employees` p ON c.`reviewed_by` = p.`id` WHERE c.`reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_hr_doc_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_hr_documents` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_hr_doc_uploader' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_hr_documents` c LEFT JOIN `employees` p ON c.`uploaded_by` = p.`id` WHERE c.`uploaded_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_notifications_application' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_notifications` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_notifications_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_notifications` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_notifications_query' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_notifications` c LEFT JOIN `queries` p ON c.`query_id` = p.`id` WHERE c.`query_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_onboarding_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_onboarding_approvals` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_onboarding_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_onboarding_approvals` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_onboarding_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_onboarding_approvals` c LEFT JOIN `employees` p ON c.`reviewed_by` = p.`id` WHERE c.`reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_payouts_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_payouts` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_branch' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `organization_branches` p ON c.`branch_id` = p.`id` WHERE c.`branch_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_hr_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `employees` p ON c.`hr_reviewed_by` = p.`id` WHERE c.`hr_reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_md_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `employees` p ON c.`md_reviewed_by` = p.`id` WHERE c.`md_reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_region' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `organization_regions` p ON c.`region_id` = p.`id` WHERE c.`region_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_regional_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `employees` p ON c.`regional_manager_id` = p.`id` WHERE c.`regional_manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_regional_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `employees` p ON c.`regional_reviewed_by` = p.`id` WHERE c.`regional_reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_promotion_requester' AS constraint_name, COUNT(*) AS orphan_count FROM `employee_promotion_requests` c LEFT JOIN `employees` p ON c.`requested_by` = p.`id` WHERE c.`requested_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `employees` c LEFT JOIN `employees` p ON c.`manager_id` = p.`id` WHERE c.`manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_org_branch' AS constraint_name, COUNT(*) AS orphan_count FROM `employees` c LEFT JOIN `organization_branches` p ON c.`branch_id` = p.`id` WHERE c.`branch_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_employee_org_region' AS constraint_name, COUNT(*) AS orphan_count FROM `employees` c LEFT JOIN `organization_regions` p ON c.`region_id` = p.`id` WHERE c.`region_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_allocation_branch' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_allocation_rules` c LEFT JOIN `organization_branches` p ON c.`target_branch_id` = p.`id` WHERE c.`target_branch_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_allocation_created_by' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_allocation_rules` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_allocation_last_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_allocation_rules` c LEFT JOIN `employees` p ON c.`last_assigned_employee_id` = p.`id` WHERE c.`last_assigned_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_allocation_region' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_allocation_rules` c LEFT JOIN `organization_regions` p ON c.`target_region_id` = p.`id` WHERE c.`target_region_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_followup_application' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_followups` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_followup_created_by' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_followups` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_followup_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_followups` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_alert_application' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_management_alerts` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_alert_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_management_alerts` c LEFT JOIN `employees` p ON c.`assigned_employee_id` = p.`id` WHERE c.`assigned_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lmf_application' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_management_followups` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lmf_creator' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_management_followups` c LEFT JOIN `employees` p ON c.`created_by` = p.`id` WHERE c.`created_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lmf_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_management_followups` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_report_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_report_subscriptions` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_lead_sla_updated_by' AS constraint_name, COUNT(*) AS orphan_count FROM `lead_sla_policies` c LEFT JOIN `employees` p ON c.`updated_by` = p.`id` WHERE c.`updated_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_leave_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `leave_requests` c LEFT JOIN `employees` p ON c.`employee_id` = p.`id` WHERE c.`employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_leave_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `leave_requests` c LEFT JOIN `employees` p ON c.`manager_id` = p.`id` WHERE c.`manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_leave_reviewer' AS constraint_name, COUNT(*) AS orphan_count FROM `leave_requests` c LEFT JOIN `employees` p ON c.`reviewed_by` = p.`id` WHERE c.`reviewed_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_delivery_outbox' AS constraint_name, COUNT(*) AS orphan_count FROM `notification_delivery_events` c LEFT JOIN `notification_outbox` p ON c.`outbox_id` = p.`id` WHERE c.`outbox_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_notif_app' AS constraint_name, COUNT(*) AS orphan_count FROM `notifications` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_org_audit_actor' AS constraint_name, COUNT(*) AS orphan_count FROM `organization_audit_log` c LEFT JOIN `employees` p ON c.`actor_employee_id` = p.`id` WHERE c.`actor_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_org_audit_target' AS constraint_name, COUNT(*) AS orphan_count FROM `organization_audit_log` c LEFT JOIN `employees` p ON c.`target_employee_id` = p.`id` WHERE c.`target_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_org_branch_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `organization_branches` c LEFT JOIN `employees` p ON c.`branch_manager_id` = p.`id` WHERE c.`branch_manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_org_branch_region' AS constraint_name, COUNT(*) AS orphan_count FROM `organization_branches` c LEFT JOIN `organization_regions` p ON c.`region_id` = p.`id` WHERE c.`region_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_org_region_manager' AS constraint_name, COUNT(*) AS orphan_count FROM `organization_regions` c LEFT JOIN `employees` p ON c.`regional_manager_id` = p.`id` WHERE c.`regional_manager_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_performance_target_set_by' AS constraint_name, COUNT(*) AS orphan_count FROM `performance_targets` c LEFT JOIN `employees` p ON c.`set_by` = p.`id` WHERE c.`set_by` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_query_app' AS constraint_name, COUNT(*) AS orphan_count FROM `queries` c LEFT JOIN `applications` p ON c.`application_id` = p.`id` WHERE c.`application_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_query_customer' AS constraint_name, COUNT(*) AS orphan_count FROM `queries` c LEFT JOIN `customers` p ON c.`customer_id` = p.`id` WHERE c.`customer_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_query_employee' AS constraint_name, COUNT(*) AS orphan_count FROM `queries` c LEFT JOIN `employees` p ON c.`assigned_employee_id` = p.`id` WHERE c.`assigned_employee_id` IS NOT NULL AND p.`id` IS NULL
UNION ALL
SELECT 'fk_qmsg_query' AS constraint_name, COUNT(*) AS orphan_count FROM `query_messages` c LEFT JOIN `queries` p ON c.`query_id` = p.`id` WHERE c.`query_id` IS NOT NULL AND p.`id` IS NULL;

