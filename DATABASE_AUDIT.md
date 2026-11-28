# Database audit

## Scope and source authority

This report is based on the supplied `sobhakrita_godaddy_export_new.sql` and the two SQL files in the original source ZIP. The export is the source of truth for the database structure and records included in `godaddy_complete.sql`. The original fresh-install SQL was used only to identify default master/reference rows and historical schema-install operations. No production records were fabricated.

## Inventory summary

- Tables: **59**.
- Columns: **672** (counted from the 59 exported `CREATE TABLE` statements).
- Foreign-key constraints: **95**.
- Indexes: included in the table definitions; primary, unique and normal indexes are preserved.
- Data statements: **26 INSERT statements containing 206 rows across 26 tables**.
- Empty tables in the supplied export: **33**; they are created but no records are fabricated for them.
- A quote-aware static check of the 206 exported rows found no orphaned values for the 95 declared foreign keys; the final SQL also re-adds constraints with checks enabled and includes read-only orphan-count queries.
- Database engine: all tables use InnoDB.
- Default table character set/collation: `utf8mb4` / `utf8mb4_unicode_ci`.
- JSON columns and enums are present. Two CHECK constraints are present: `chk_employee_code_sequence_range` (`branch_number <= 999` and `last_employee_number <= 999`) and `chk_performance_target_nonnegative` (`target_amount >= 0`). No generated columns are present. MySQL 8.0.16+ is recommended because earlier MySQL 8.0 releases parsed but did not enforce CHECK constraints.

## Table and column inventory

### `account_reference_details`

Columns (6): `id` (bigint unsigned), `account_type` (enum('customer','employee')), `account_id` (bigint unsigned), `encrypted_details` (longtext), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `application_assignment_history`

Columns (8): `id` (bigint unsigned), `application_id` (bigint unsigned), `previous_employee_id` (bigint unsigned), `new_employee_id` (bigint unsigned), `changed_by` (bigint unsigned), `changed_by_type` (enum('employee','admin','system')), `reason` (varchar(500)), `created_at` (datetime).

Export data: 0 row(s) included.

### `application_history`

Columns (10): `id` (bigint unsigned), `application_id` (bigint unsigned), `actor_user_id` (bigint unsigned), `actor_user_type` (enum('customer','employee','admin','system')), `event_type` (varchar(40)), `old_value` (varchar(255)), `new_value` (varchar(255)), `note` (text), `visibility` (enum('customer','internal')), `created_at` (datetime).

Export data: 0 row(s) included.

### `applications`

Columns (28): `id` (bigint unsigned), `reference_number` (varchar(24)), `customer_id` (bigint unsigned), `assigned_employee_id` (bigint unsigned), `assigned_branch_id_snapshot` (bigint unsigned), `assigned_region_id_snapshot` (bigint unsigned), `lender_id` (bigint unsigned), `application_type` (enum('loan','insurance')), `product_name` (varchar(160)), `customer_name` (varchar(120)), `phone` (varchar(20)), `email` (varchar(190)), `payload_json` (json), `encrypted_payload` (mediumtext), `status` (enum('Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Agreement Pending','Disbursal in Progress','Disbursed','Rejected','Withdrawn','Closed')), `priority` (enum('Low','Normal','High','Urgent')), `submitted_at` (datetime), `updated_at` (datetime), `closed_at` (datetime), `lead_source` (varchar(40)), `lead_source_detail` (varchar(160)), `lost_reason` (varchar(80)), `lost_reason_note` (varchar(1000)), `stage_entered_at` (datetime), `sla_due_at` (datetime), `sla_breached_at` (datetime), `last_customer_contact_at` (datetime), `next_followup_at` (datetime).

Export data: 0 row(s) included.

### `audit_logs`

Columns (9): `id` (bigint unsigned), `actor_user_id` (bigint unsigned), `actor_user_type` (enum('customer','employee','admin','system')), `action` (varchar(100)), `entity_type` (varchar(60)), `entity_id` (bigint unsigned), `ip_address` (varchar(45)), `details_json` (json), `created_at` (datetime).

Export data: 71 row(s) included.

### `auth_sessions`

Columns (6): `token_hash` (char(64)), `user_id` (bigint unsigned), `user_type` (enum('customer','employee','admin')), `expires_at` (datetime), `created_at` (datetime), `last_seen_at` (datetime).

Export data: 3 row(s) included.

### `career_application_history`

Columns (8): `id` (bigint unsigned), `application_id` (bigint unsigned), `from_stage` (varchar(50)), `to_stage` (varchar(50)), `action_note` (varchar(2000)), `actor_employee_id` (bigint unsigned), `actor_label` (varchar(120)), `created_at` (datetime).

Export data: 13 row(s) included.

### `career_applications`

Columns (16): `id` (bigint unsigned), `application_number` (varchar(40)), `job_id` (bigint unsigned), `candidate_id` (bigint unsigned), `stage` (enum('Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn')), `status` (enum('Open','Closed')), `resume_path` (varchar(500)), `resume_original_name` (varchar(255)), `resume_mime_type` (varchar(120)), `resume_size_bytes` (int unsigned), `cover_note` (text), `rejection_reason` (varchar(1000)), `source` (varchar(40)), `submitted_at` (datetime), `updated_at` (datetime), `closed_at` (datetime).

Export data: 2 row(s) included.

### `career_candidate_documents`

Columns (12): `id` (bigint unsigned), `application_id` (bigint unsigned), `document_type` (varchar(60)), `title` (varchar(180)), `original_name` (varchar(255)), `stored_name` (varchar(120)), `mime_type` (varchar(120)), `size_bytes` (int unsigned), `issued_by` (bigint unsigned), `effective_date` (date), `reference_number` (varchar(100)), `created_at` (datetime).

Export data: 2 row(s) included.

### `career_candidate_workflow`

Columns (9): `id` (bigint unsigned), `submission_id` (bigint unsigned), `stage` (varchar(60)), `interview_at` (datetime), `assigned_interviewer` (varchar(160)), `notes` (text), `updated_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `career_candidates`

Columns (13): `id` (bigint unsigned), `candidate_code` (varchar(32)), `full_name` (varchar(160)), `email` (varchar(254)), `mobile` (varchar(15)), `current_location` (varchar(180)), `experience` (varchar(80)), `aadhaar_match_hash` (char(64)), `mobile_match_hash` (char(64)), `identity_verified` (tinyint(1)), `consent_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 2 row(s) included.

### `career_interview_panel_members`

Columns (3): `interview_id` (bigint unsigned), `employee_id` (bigint unsigned), `created_at` (datetime).

Export data: 2 row(s) included.

### `career_interviews`

Columns (11): `id` (bigint unsigned), `application_id` (bigint unsigned), `round_name` (varchar(120)), `scheduled_at` (datetime), `interviewer_employee_id` (bigint unsigned), `status` (enum('Scheduled','Completed','Cancelled','No Show')), `feedback` (text), `rating` (tinyint unsigned), `created_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 2 row(s) included.

### `career_job_postings`

Columns (20): `id` (bigint unsigned), `job_code` (varchar(32)), `title` (varchar(180)), `department` (varchar(120)), `location` (varchar(180)), `employment_type` (varchar(50)), `experience_min` (decimal(4,1)), `experience_max` (decimal(4,1)), `openings` (int unsigned), `description` (mediumtext), `qualifications` (text), `salary_range` (varchar(120)), `hiring_manager_id` (bigint unsigned), `status` (enum('Draft','Pending Approval','Published','Paused','Closed','Archived')), `publish_at` (datetime), `close_at` (datetime), `created_by` (bigint unsigned), `updated_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 1 row(s) included.

### `career_offer_approvals`

Columns (13): `id` (bigint unsigned), `application_id` (bigint unsigned), `annual_ctc` (decimal(14,2)), `monthly_ctc` (decimal(14,2)), `fixed_pay` (decimal(14,2)), `variable_pay` (decimal(14,2)), `notes` (text), `status` (enum('Pending MD Approval','Approved','Rejected')), `submitted_by` (bigint unsigned), `submitted_at` (datetime), `reviewed_by` (bigint unsigned), `reviewed_at` (datetime), `review_note` (varchar(2000)).

Export data: 3 row(s) included.

### `career_openings`

Columns (12): `id` (bigint unsigned), `title` (varchar(160)), `department` (varchar(120)), `location` (varchar(160)), `employment_type` (varchar(60)), `description` (text), `qualifications` (text), `closing_date` (date), `is_published` (tinyint(1)), `created_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `career_preoffer_documents`

Columns (15): `id` (bigint unsigned), `application_id` (bigint unsigned), `requirement_id` (bigint unsigned), `document_title` (varchar(160)), `original_name` (varchar(255)), `stored_name` (varchar(120)), `mime_type` (varchar(120)), `size_bytes` (int unsigned), `uploaded_by` (bigint unsigned), `upload_source` (varchar(80)), `verification_status` (enum('Pending','Verified','Rejected','Needs Clarification')), `verification_note` (varchar(1500)), `verified_by` (bigint unsigned), `verified_at` (datetime), `created_at` (datetime).

Export data: 9 row(s) included.

### `career_preoffer_requirements`

Columns (6): `id` (bigint unsigned), `application_id` (bigint unsigned), `document_title` (varchar(160)), `is_mandatory` (tinyint(1)), `created_by` (bigint unsigned), `created_at` (datetime).

Export data: 9 row(s) included.

### `chat_messages`

Columns (6): `id` (bigint unsigned), `session_id` (bigint unsigned), `sender_user_id` (bigint unsigned), `sender_type` (enum('customer','sobhi','employee','admin','system')), `message_text` (text), `created_at` (datetime).

Export data: 0 row(s) included.

### `chat_sessions`

Columns (7): `id` (bigint unsigned), `customer_id` (bigint unsigned), `query_id` (bigint unsigned), `status` (enum('Open','Closed')), `close_consented_at` (datetime), `started_at` (datetime), `closed_at` (datetime).

Export data: 0 row(s) included.

### `customers`

Columns (12): `id` (bigint unsigned), `full_name` (varchar(120)), `email` (varchar(190)), `phone` (varchar(20)), `password_hash` (varchar(255)), `is_active` (tinyint(1)), `email_verified_at` (datetime), `created_at` (datetime), `updated_at` (datetime), `last_login_at` (datetime), `phone_verified_at` (datetime), `google_sub` (varchar(255)).

Export data: 0 row(s) included.

### `document_requests`

Columns (13): `id` (bigint unsigned), `application_id` (bigint unsigned), `requested_by` (bigint unsigned), `requested_by_type` (enum('customer','employee','admin','system')), `document_name` (varchar(160)), `instructions` (text), `due_at` (datetime), `status` (enum('Requested','Uploaded','Accepted','Rejected')), `reviewed_by` (bigint unsigned), `reviewed_by_type` (enum('customer','employee','admin','system')), `review_note` (text), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `documents`

Columns (14): `id` (bigint unsigned), `request_id` (bigint unsigned), `customer_id` (bigint unsigned), `application_id` (bigint unsigned), `category` (varchar(80)), `uploaded_by` (bigint unsigned), `uploaded_by_type` (enum('customer','employee','admin','system')), `original_name` (varchar(255)), `stored_name` (varchar(255)), `storage_path` (varchar(500)), `mime_type` (varchar(100)), `size_bytes` (bigint unsigned), `review_status` (enum('Pending','Accepted','Rejected')), `created_at` (datetime).

Export data: 0 row(s) included.

### `employee_code_sequences`

Columns (3): `branch_number` (int unsigned), `last_employee_number` (int unsigned), `updated_at` (datetime).

Export data: 1 row(s) included.

### `employee_compensation_history`

Columns (8): `id` (bigint unsigned), `employee_id` (bigint unsigned), `annual_ctc` (decimal(14,2)), `monthly_ctc` (decimal(14,2)), `effective_from` (date), `change_reason` (varchar(200)), `created_by` (bigint unsigned), `created_at` (datetime).

Export data: 1 row(s) included.

### `employee_document_requests`

Columns (11): `id` (bigint unsigned), `employee_id` (bigint unsigned), `document_type` (varchar(80)), `notes` (varchar(1000)), `status` (enum('Pending','In Progress','Fulfilled','Rejected')), `requested_at` (datetime), `fulfilled_document_id` (bigint unsigned), `fulfilled_by` (bigint unsigned), `fulfilled_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `employee_exit_requests`

Columns (18): `id` (bigint unsigned), `employee_id` (bigint unsigned), `manager_id` (bigint unsigned), `reason` (varchar(2000)), `requested_last_working_day` (date), `approved_last_working_day` (date), `status` (enum('Pending','Approved','Rejected','Cancellation Pending','Cancelled','Completed')), `manager_note` (varchar(2000)), `reviewed_by` (bigint unsigned), `reviewed_at` (datetime), `cancellation_reason` (varchar(2000)), `cancellation_requested_at` (datetime), `cancellation_reviewed_by` (bigint unsigned), `cancellation_reviewed_at` (datetime), `offboarded_at` (datetime), `credentials_cleaned_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `employee_hr_documents`

Columns (10): `id` (bigint unsigned), `employee_id` (bigint unsigned), `category` (varchar(80)), `title` (varchar(160)), `original_name` (varchar(255)), `stored_name` (varchar(255)), `mime_type` (varchar(100)), `size_bytes` (bigint unsigned), `uploaded_by` (bigint unsigned), `created_at` (datetime).

Export data: 1 row(s) included.

### `employee_notifications`

Columns (8): `id` (bigint unsigned), `employee_id` (bigint unsigned), `application_id` (bigint unsigned), `query_id` (bigint unsigned), `event_key` (varchar(80)), `detail` (text), `is_read` (tinyint(1)), `created_at` (datetime).

Export data: 3 row(s) included.

### `employee_onboarding_approvals`

Columns (13): `id` (bigint unsigned), `employee_id` (bigint unsigned), `created_by` (bigint unsigned), `status` (enum('Pending MD Approval','Approved','Rejected')), `reason` (varchar(1000)), `proposed_annual_ctc` (decimal(14,2)), `proposed_monthly_ctc` (decimal(14,2)), `reviewed_by` (bigint unsigned), `reviewed_at` (datetime), `review_note` (varchar(2000)), `appointment_letter_sent_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 1 row(s) included.

### `employee_payouts`

Columns (13): `id` (bigint unsigned), `employee_id` (bigint unsigned), `period_label` (varchar(40)), `period_start` (date), `payment_date` (date), `gross_amount` (decimal(12,2)), `deductions` (decimal(12,2)), `net_amount` (decimal(12,2)), `status` (enum('Pending','Paid','On Hold')), `reference` (varchar(120)), `created_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `employee_promotion_requests`

Columns (23): `id` (bigint unsigned), `employee_id` (bigint unsigned), `requested_by` (bigint unsigned), `branch_id` (bigint unsigned), `region_id` (bigint unsigned), `current_designation` (varchar(60)), `proposed_designation` (varchar(60)), `proposed_annual_ctc` (decimal(14,2)), `reason` (varchar(2000)), `status` (enum('Pending Regional Review','Pending HR Approval','Pending MD Approval','Approved','Rejected')), `regional_manager_id` (bigint unsigned), `regional_reviewed_by` (bigint unsigned), `regional_reviewed_at` (datetime), `regional_note` (varchar(2000)), `hr_reviewed_by` (bigint unsigned), `hr_reviewed_at` (datetime), `hr_note` (varchar(2000)), `md_reviewed_by` (bigint unsigned), `md_reviewed_at` (datetime), `md_note` (varchar(2000)), `effective_date` (date), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `employees`

Columns (41): `id` (bigint unsigned), `full_name` (varchar(120)), `first_name` (varchar(120)), `last_name` (varchar(120)), `email` (varchar(190)), `phone` (varchar(20)), `password_hash` (varchar(255)), `role` (enum('employee','admin')), `is_active` (tinyint(1)), `must_change_password` (tinyint(1)), `created_at` (datetime), `updated_at` (datetime), `last_login_at` (datetime), `team_name` (varchar(100)), `job_title` (varchar(100)), `manager_id` (bigint unsigned), `employee_code` (varchar(40)), `employment_type` (varchar(40)), `date_of_joining` (date), `esic_number` (varchar(40)), `uan_number` (varchar(40)), `biography` (text), `date_of_birth` (date), `gender` (varchar(40)), `address_line1` (varchar(190)), `address_line2` (varchar(190)), `city` (varchar(100)), `district` (varchar(100)), `mandal` (varchar(100)), `state` (varchar(100)), `postal_code` (varchar(20)), `emergency_contact_name` (varchar(120)), `emergency_contact_relationship` (varchar(80)), `emergency_contact_phone` (varchar(20)), `email_verified_at` (datetime), `phone_verified_at` (datetime), `designation` (varchar(60)), `region_id` (bigint unsigned), `branch_id` (bigint unsigned), `employment_status` (enum('Pending','Active','On Leave','Notice Period','Exited')), `role_effective_from` (date).

Export data: 5 row(s) included.

### `holidays`

Columns (6): `id` (bigint unsigned), `holiday_date` (date), `holiday_name` (varchar(160)), `created_by` (bigint unsigned), `created_at` (timestamp), `updated_at` (timestamp).

Export data: 0 row(s) included.

### `lead_allocation_rules`

Columns (12): `id` (bigint unsigned), `scope_type` (enum('global','region','branch')), `scope_id` (bigint unsigned), `strategy` (enum('least_loaded','round_robin')), `target_region_id` (bigint unsigned), `target_branch_id` (bigint unsigned), `max_open_leads` (int unsigned), `enabled` (tinyint(1)), `last_assigned_employee_id` (bigint unsigned), `created_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `lead_followups`

Columns (11): `id` (bigint unsigned), `application_id` (bigint unsigned), `employee_id` (bigint unsigned), `due_at` (datetime), `note` (varchar(1000)), `status` (enum('Pending','Completed','Cancelled')), `reminder_sent_at` (datetime), `created_by` (bigint unsigned), `completed_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `lead_management_alerts`

Columns (12): `id` (bigint unsigned), `application_id` (bigint unsigned), `alert_type` (enum('sla_breach','stale_lead','unassigned_lead','duplicate_lead','followup_overdue')), `severity` (enum('info','warning','critical')), `title` (varchar(180)), `message` (varchar(1000)), `dedupe_key` (varchar(190)), `assigned_employee_id` (bigint unsigned), `status` (enum('Open','Acknowledged','Resolved')), `created_at` (datetime), `acknowledged_at` (datetime), `resolved_at` (datetime).

Export data: 0 row(s) included.

### `lead_management_followups`

Columns (14): `id` (bigint unsigned), `application_id` (bigint unsigned), `employee_id` (bigint unsigned), `created_by` (bigint unsigned), `message` (varchar(1500)), `status` (enum('Open','Acknowledged','In Progress','Response Submitted','Resolved')), `response_text` (varchar(2000)), `resolution_note` (varchar(2000)), `response_due_at` (datetime), `acknowledged_at` (datetime), `responded_at` (datetime), `resolved_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `lead_management_report_runs`

Columns (15): `id` (bigint unsigned), `schedule_id` (bigint unsigned), `created_by` (bigint unsigned), `schedule_name` (varchar(100)), `frequency` (varchar(16)), `report_types` (text), `format` (varchar(16)), `recipient_emails` (text), `status` (enum('Processing','Sent','Retrying','Failed')), `attempt_number` (tinyint unsigned), `recipient_count` (smallint unsigned), `row_count` (int unsigned), `started_at` (datetime), `completed_at` (datetime), `error_message` (varchar(1000)).

Export data: 0 row(s) included.

### `lead_management_report_schedules`

Columns (22): `id` (bigint unsigned), `created_by` (bigint unsigned), `name` (varchar(100)), `report_types` (text), `frequency` (enum('daily','weekly','monthly')), `run_time` (time), `day_of_week` (tinyint unsigned), `day_of_month` (tinyint unsigned), `output_format` (enum('excel','pdf','both')), `recipient_emails` (text), `scope_type` (enum('all','region','branch')), `scope_id` (bigint unsigned), `enabled` (tinyint(1)), `status` (enum('Active','Paused')), `next_run_at` (datetime), `retry_at` (datetime), `retry_count` (tinyint unsigned), `last_run_at` (datetime), `last_success_at` (datetime), `last_error` (varchar(1000)), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `lead_report_subscriptions`

Columns (10): `id` (bigint unsigned), `employee_id` (bigint unsigned), `frequency` (enum('weekly','monthly')), `enabled` (tinyint(1)), `recipient_emails` (text), `last_sent_at` (datetime), `next_run_at` (datetime), `last_error` (varchar(500)), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `lead_sla_policies`

Columns (8): `id` (bigint unsigned), `status_name` (varchar(60)), `target_hours` (int unsigned), `escalation_hours` (int unsigned), `is_active` (tinyint(1)), `updated_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `leave_policies`

Columns (8): `id` (bigint unsigned), `leave_type` (varchar(80)), `annual_days` (decimal(7,2)), `prorate_by_joining_date` (tinyint(1)), `is_active` (tinyint(1)), `sort_order` (int), `created_at` (timestamp), `updated_at` (timestamp).

Export data: 0 row(s) included.

### `leave_requests`

Columns (13): `id` (bigint unsigned), `employee_id` (bigint unsigned), `manager_id` (bigint unsigned), `leave_type` (varchar(60)), `start_date` (date), `end_date` (date), `reason` (text), `status` (enum('Pending','Approved','Rejected','Cancelled')), `remarks` (text), `reviewed_by` (bigint unsigned), `reviewed_at` (datetime), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `lenders`

Columns (6): `id` (bigint unsigned), `name` (varchar(160)), `dsa_code` (varchar(64)), `is_active` (tinyint(1)), `created_at` (datetime), `updated_at` (datetime).

Export data: 1 row(s) included.

### `login_security_attempts`

Columns (6): `id` (bigint unsigned), `user_type` (enum('customer','employee')), `user_id` (bigint unsigned), `failed_attempts` (tinyint unsigned), `locked_until` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `notification_delivery_events`

Columns (6): `id` (bigint unsigned), `outbox_id` (bigint unsigned), `event_type` (varchar(40)), `provider_message_id` (varchar(190)), `payload` (json), `created_at` (datetime).

Export data: 11 row(s) included.

### `notification_outbox`

Columns (17): `id` (bigint unsigned), `user_id` (bigint unsigned), `user_type` (enum('customer','employee','admin')), `event_key` (varchar(120)), `channel` (enum('email','sms','whatsapp')), `recipient` (varchar(190)), `subject` (varchar(255)), `message` (text), `application_id` (bigint unsigned), `query_id` (bigint unsigned), `status` (enum('queued','processing','sent','failed')), `attempts` (tinyint unsigned), `next_attempt_at` (datetime), `sent_at` (datetime), `last_error` (varchar(1000)), `created_at` (datetime), `updated_at` (datetime).

Export data: 6 row(s) included.

### `notification_preferences`

Columns (8): `id` (bigint unsigned), `user_id` (bigint unsigned), `user_type` (enum('customer','employee','admin')), `email_enabled` (tinyint(1)), `sms_enabled` (tinyint(1)), `whatsapp_enabled` (tinyint(1)), `in_app_enabled` (tinyint(1)), `updated_at` (datetime).

Export data: 0 row(s) included.

### `notifications`

Columns (11): `id` (bigint unsigned), `user_id` (bigint unsigned), `user_type` (enum('customer','employee','admin','system')), `application_id` (bigint unsigned), `channel` (enum('email','sms','in_app')), `event_key` (varchar(100)), `status` (enum('Queued','Sent','Failed')), `detail` (text), `is_read` (tinyint(1)), `created_at` (datetime), `sent_at` (datetime).

Export data: 0 row(s) included.

### `organization_audit_log`

Columns (8): `id` (bigint unsigned), `actor_employee_id` (bigint unsigned), `target_employee_id` (bigint unsigned), `action` (varchar(80)), `old_values` (json), `new_values` (json), `reason` (varchar(1000)), `created_at` (datetime).

Export data: 2 row(s) included.

### `organization_branches`

Columns (9): `id` (bigint unsigned), `region_id` (bigint unsigned), `name` (varchar(120)), `branch_code` (varchar(40)), `branch_manager_id` (bigint unsigned), `address` (varchar(255)), `is_active` (tinyint(1)), `created_at` (datetime), `branch_number` (int unsigned).

Export data: 1 row(s) included.

### `organization_regions`

Columns (5): `id` (bigint unsigned), `name` (varchar(120)), `regional_manager_id` (bigint unsigned), `is_active` (tinyint(1)), `created_at` (datetime).

Export data: 1 row(s) included.

### `password_reset_delivery_events`

Columns (6): `id` (bigint unsigned), `user_id` (bigint unsigned), `user_type` (enum('customer','employee')), `channel` (enum('email','whatsapp')), `challenge_hash` (char(64)), `created_at` (datetime).

Export data: 1 row(s) included.

### `password_reset_otps`

Columns (19): `id` (bigint unsigned), `challenge_hash` (char(64)), `user_id` (bigint unsigned), `user_type` (enum('customer','employee','admin')), `otp_hash` (char(64)), `delivery_method` (enum('email','mobile','both')), `mobile_channel` (enum('sms','whatsapp')), `expires_at` (datetime), `attempts` (tinyint unsigned), `max_attempts` (tinyint unsigned), `resend_count` (tinyint unsigned), `last_sent_at` (datetime), `verified_at` (datetime), `reset_token_hash` (char(64)), `reset_expires_at` (datetime), `consumed_at` (datetime), `request_ip_hash` (char(64)), `created_at` (datetime), `updated_at` (datetime).

Export data: 1 row(s) included.

### `performance_targets`

Columns (8): `id` (bigint unsigned), `scope_type` (enum('employee','branch','region')), `scope_id` (bigint unsigned), `period_start` (date), `target_amount` (decimal(18,2)), `set_by` (bigint unsigned), `created_at` (datetime), `updated_at` (datetime).

Export data: 0 row(s) included.

### `queries`

Columns (12): `id` (bigint unsigned), `reference_number` (varchar(24)), `customer_id` (bigint unsigned), `application_id` (bigint unsigned), `assigned_employee_id` (bigint unsigned), `subject` (varchar(180)), `category` (varchar(60)), `status` (enum('Open','In Progress','Waiting for Customer','Closed')), `priority` (enum('Low','Normal','High','Urgent')), `created_at` (datetime), `updated_at` (datetime), `closed_at` (datetime).

Export data: 0 row(s) included.

### `query_messages`

Columns (6): `id` (bigint unsigned), `query_id` (bigint unsigned), `sender_user_id` (bigint unsigned), `sender_type` (enum('customer','employee','admin','sobhi','system')), `message_text` (text), `created_at` (datetime).

Export data: 0 row(s) included.

### `website_submissions`

Columns (9): `id` (bigint unsigned), `submission_type` (varchar(40)), `customer_name` (varchar(120)), `phone` (varchar(20)), `email` (varchar(190)), `payload_json` (json), `created_at` (datetime), `lead_source` (varchar(40)), `lead_source_detail` (varchar(160)).

Export data: 0 row(s) included.


## Foreign-key dependency inventory

- `fk_assignment_app`: `application_assignment_history.application_id` → `applications.id` (ON DELETE CASCADE)
- `fk_assignment_new`: `application_assignment_history.new_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_assignment_previous`: `application_assignment_history.previous_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_hist_app`: `application_history.application_id` → `applications.id` (ON DELETE CASCADE)
- `fk_app_customer`: `applications.customer_id` → `customers.id` (ON DELETE RESTRICT)
- `fk_app_employee`: `applications.assigned_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_app_lender`: `applications.lender_id` → `lenders.id` (ON DELETE SET NULL)
- `fk_career_history_actor`: `career_application_history.actor_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_career_history_app`: `career_application_history.application_id` → `career_applications.id` (ON DELETE CASCADE)
- `fk_career_application_candidate`: `career_applications.candidate_id` → `career_candidates.id` (ON DELETE RESTRICT/default)
- `fk_career_application_job`: `career_applications.job_id` → `career_job_postings.id` (ON DELETE RESTRICT/default)
- `fk_candidate_documents_application`: `career_candidate_documents.application_id` → `career_applications.id` (ON DELETE CASCADE)
- `fk_candidate_documents_issuer`: `career_candidate_documents.issued_by` → `employees.id` (ON DELETE RESTRICT/default)
- `fk_career_candidate_updater`: `career_candidate_workflow.updated_by` → `employees.id` (ON DELETE SET NULL)
- `fk_career_interview_panel_employee`: `career_interview_panel_members.employee_id` → `employees.id` (ON DELETE RESTRICT)
- `fk_career_interview_panel_round`: `career_interview_panel_members.interview_id` → `career_interviews.id` (ON DELETE CASCADE)
- `fk_career_interview_app`: `career_interviews.application_id` → `career_applications.id` (ON DELETE CASCADE)
- `fk_career_interview_creator`: `career_interviews.created_by` → `employees.id` (ON DELETE RESTRICT/default)
- `fk_career_interview_interviewer`: `career_interviews.interviewer_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_career_job_creator`: `career_job_postings.created_by` → `employees.id` (ON DELETE RESTRICT/default)
- `fk_career_job_manager`: `career_job_postings.hiring_manager_id` → `employees.id` (ON DELETE SET NULL)
- `fk_career_job_updater`: `career_job_postings.updated_by` → `employees.id` (ON DELETE SET NULL)
- `fk_offer_approval_app`: `career_offer_approvals.application_id` → `career_applications.id` (ON DELETE CASCADE)
- `fk_offer_approval_reviewer`: `career_offer_approvals.reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_offer_approval_submitter`: `career_offer_approvals.submitted_by` → `employees.id` (ON DELETE RESTRICT/default)
- `fk_career_opening_creator`: `career_openings.created_by` → `employees.id` (ON DELETE SET NULL)
- `fk_preoffer_doc_app`: `career_preoffer_documents.application_id` → `career_applications.id` (ON DELETE CASCADE)
- `fk_preoffer_doc_requirement`: `career_preoffer_documents.requirement_id` → `career_preoffer_requirements.id` (ON DELETE SET NULL)
- `fk_preoffer_doc_uploader`: `career_preoffer_documents.uploaded_by` → `employees.id` (ON DELETE RESTRICT/default)
- `fk_preoffer_doc_verifier`: `career_preoffer_documents.verified_by` → `employees.id` (ON DELETE SET NULL)
- `fk_preoffer_req_app`: `career_preoffer_requirements.application_id` → `career_applications.id` (ON DELETE CASCADE)
- `fk_preoffer_req_creator`: `career_preoffer_requirements.created_by` → `employees.id` (ON DELETE RESTRICT/default)
- `fk_chatmsg_session`: `chat_messages.session_id` → `chat_sessions.id` (ON DELETE CASCADE)
- `fk_chat_customer`: `chat_sessions.customer_id` → `customers.id` (ON DELETE CASCADE)
- `fk_chat_query`: `chat_sessions.query_id` → `queries.id` (ON DELETE SET NULL)
- `fk_docreq_app`: `document_requests.application_id` → `applications.id` (ON DELETE CASCADE)
- `fk_document_request`: `documents.request_id` → `document_requests.id` (ON DELETE CASCADE)
- `fk_employee_comp_history_creator`: `employee_compensation_history.created_by` → `employees.id` (ON DELETE RESTRICT)
- `fk_employee_comp_history_employee`: `employee_compensation_history.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_employee_document_request_document`: `employee_document_requests.fulfilled_document_id` → `employee_hr_documents.id` (ON DELETE SET NULL)
- `fk_employee_document_request_employee`: `employee_document_requests.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_employee_document_request_fulfiller`: `employee_document_requests.fulfilled_by` → `employees.id` (ON DELETE SET NULL)
- `fk_exit_cancel_reviewer`: `employee_exit_requests.cancellation_reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_exit_employee`: `employee_exit_requests.employee_id` → `employees.id` (ON DELETE RESTRICT)
- `fk_exit_manager`: `employee_exit_requests.manager_id` → `employees.id` (ON DELETE RESTRICT)
- `fk_exit_reviewer`: `employee_exit_requests.reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_employee_hr_doc_employee`: `employee_hr_documents.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_employee_hr_doc_uploader`: `employee_hr_documents.uploaded_by` → `employees.id` (ON DELETE RESTRICT)
- `fk_notifications_application`: `employee_notifications.application_id` → `applications.id` (ON DELETE SET NULL)
- `fk_notifications_employee`: `employee_notifications.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_notifications_query`: `employee_notifications.query_id` → `queries.id` (ON DELETE SET NULL)
- `fk_employee_onboarding_creator`: `employee_onboarding_approvals.created_by` → `employees.id` (ON DELETE RESTRICT)
- `fk_employee_onboarding_employee`: `employee_onboarding_approvals.employee_id` → `employees.id` (ON DELETE RESTRICT)
- `fk_employee_onboarding_reviewer`: `employee_onboarding_approvals.reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_payouts_employee`: `employee_payouts.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_promotion_branch`: `employee_promotion_requests.branch_id` → `organization_branches.id` (ON DELETE SET NULL)
- `fk_promotion_employee`: `employee_promotion_requests.employee_id` → `employees.id` (ON DELETE RESTRICT)
- `fk_promotion_hr_reviewer`: `employee_promotion_requests.hr_reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_promotion_md_reviewer`: `employee_promotion_requests.md_reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_promotion_region`: `employee_promotion_requests.region_id` → `organization_regions.id` (ON DELETE SET NULL)
- `fk_promotion_regional_manager`: `employee_promotion_requests.regional_manager_id` → `employees.id` (ON DELETE SET NULL)
- `fk_promotion_regional_reviewer`: `employee_promotion_requests.regional_reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_promotion_requester`: `employee_promotion_requests.requested_by` → `employees.id` (ON DELETE RESTRICT)
- `fk_employee_manager`: `employees.manager_id` → `employees.id` (ON DELETE SET NULL)
- `fk_employee_org_branch`: `employees.branch_id` → `organization_branches.id` (ON DELETE SET NULL)
- `fk_employee_org_region`: `employees.region_id` → `organization_regions.id` (ON DELETE SET NULL)
- `fk_lead_allocation_branch`: `lead_allocation_rules.target_branch_id` → `organization_branches.id` (ON DELETE SET NULL)
- `fk_lead_allocation_created_by`: `lead_allocation_rules.created_by` → `employees.id` (ON DELETE SET NULL)
- `fk_lead_allocation_last_employee`: `lead_allocation_rules.last_assigned_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_lead_allocation_region`: `lead_allocation_rules.target_region_id` → `organization_regions.id` (ON DELETE SET NULL)
- `fk_lead_followup_application`: `lead_followups.application_id` → `applications.id` (ON DELETE CASCADE)
- `fk_lead_followup_created_by`: `lead_followups.created_by` → `employees.id` (ON DELETE SET NULL)
- `fk_lead_followup_employee`: `lead_followups.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_lead_alert_application`: `lead_management_alerts.application_id` → `applications.id` (ON DELETE CASCADE)
- `fk_lead_alert_employee`: `lead_management_alerts.assigned_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_lmf_application`: `lead_management_followups.application_id` → `applications.id` (ON DELETE CASCADE)
- `fk_lmf_creator`: `lead_management_followups.created_by` → `employees.id` (ON DELETE SET NULL)
- `fk_lmf_employee`: `lead_management_followups.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_lead_report_employee`: `lead_report_subscriptions.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_lead_sla_updated_by`: `lead_sla_policies.updated_by` → `employees.id` (ON DELETE SET NULL)
- `fk_leave_employee`: `leave_requests.employee_id` → `employees.id` (ON DELETE CASCADE)
- `fk_leave_manager`: `leave_requests.manager_id` → `employees.id` (ON DELETE SET NULL)
- `fk_leave_reviewer`: `leave_requests.reviewed_by` → `employees.id` (ON DELETE SET NULL)
- `fk_delivery_outbox`: `notification_delivery_events.outbox_id` → `notification_outbox.id` (ON DELETE CASCADE)
- `fk_notif_app`: `notifications.application_id` → `applications.id` (ON DELETE SET NULL)
- `fk_org_audit_actor`: `organization_audit_log.actor_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_org_audit_target`: `organization_audit_log.target_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_org_branch_manager`: `organization_branches.branch_manager_id` → `employees.id` (ON DELETE SET NULL)
- `fk_org_branch_region`: `organization_branches.region_id` → `organization_regions.id` (ON DELETE SET NULL)
- `fk_org_region_manager`: `organization_regions.regional_manager_id` → `employees.id` (ON DELETE SET NULL)
- `fk_performance_target_set_by`: `performance_targets.set_by` → `employees.id` (ON DELETE SET NULL)
- `fk_query_app`: `queries.application_id` → `applications.id` (ON DELETE SET NULL)
- `fk_query_customer`: `queries.customer_id` → `customers.id` (ON DELETE CASCADE)
- `fk_query_employee`: `queries.assigned_employee_id` → `employees.id` (ON DELETE SET NULL)
- `fk_qmsg_query`: `query_messages.query_id` → `queries.id` (ON DELETE CASCADE)

## Database-side business logic

### Exported triggers

**`trg_applications_org_snapshot_insert`**
- Timing: `BEFORE INSERT` on `applications`.
- Tables read: `employees`; row being changed: `applications`.
- Behavior: when `assigned_employee_id` is non-NULL, fill missing `assigned_branch_id_snapshot` and `assigned_region_id_snapshot` from the assigned employee. Existing non-NULL snapshot values are retained through `COALESCE`.
- Workflows: application creation where an employee is assigned at creation, including employee-originated application flows.

**`trg_applications_org_snapshot_update`**
- Timing: `BEFORE UPDATE` on `applications`.
- Tables read: `employees`; row being changed: `applications`.
- Behavior: same fill-if-missing behavior for branch and region attribution snapshots on updates.
- Workflows: assignment/reassignment, manager reassignment and offboarding reassignment paths.

**GoDaddy compatibility:** the trigger body is ordinary MySQL trigger logic, but both exported objects have `DEFINER=\`root\`@\`localhost\``. A shared/managed database user normally cannot impersonate root or set arbitrary definers. The export also restores trigger session collation `utf8mb4_0900_ai_ci`, which is unnecessary for the trigger body and can be version-sensitive. The consolidated SQL omits both triggers rather than attempting privileged creation.

**Node.js replacement:** the current API explicitly writes the snapshot columns in all identified write paths:
- application INSERT: `node-api.js` application creation writes both snapshot columns;
- automatic assignment: assignment helper writes both snapshot columns;
- admin/manager assignment and reassignment: updates use `COALESCE` and derive values from the previous/target employee and branch;
- employee offboarding reassignment: update preserves/fills the snapshots;
- manager reassignment and lead operations reassignment: update preserves/fills the snapshots.

The API uses parameterized values for these writes. The trigger did not contain additional notifications, history records, or other side effects. The existing Node.js logic is the authoritative replacement. If future code writes directly to `applications` outside these API paths, it must call the same snapshot logic or the database invariant will no longer be enforced automatically.

### Stored procedures, functions, events and views

- Supplied database export: no stored procedures, stored functions, events or views.
- Original `SFS-COMPLETE-FRESH-INSTALL.sql`: contains one temporary migration helper procedure, `sfs_add_career_column_if_missing`, which checks `information_schema.COLUMNS` and executes conditional `ALTER TABLE ADD COLUMN` through `PREPARE/EXECUTE`. The script calls it five times for candidate resume/profile metadata and drops it afterward. The exported final tables already contain those columns, so the helper is not required at runtime or in the consolidated clean-install SQL.
- The fresh-install SQL also contains prepared statements for conditional column additions and recipient-column migration. Those are historical/idempotent migration mechanics, not application runtime business logic; the exported final schema already includes their result.
- No cursor, SIGNAL/RESIGNAL, SQL SECURITY, SET GLOBAL, CREATE EVENT, or stored function dependency was found in the supplied export or application SQL files.
- The word `CALL` in the exported SQL also occurs in text content; it is not a routine invocation in the database dump.

### Application-side database behavior

The application uses `mysql2/promise` pools, parameterized `execute()` calls, and explicit transaction boundaries (`beginTransaction`, `commit`, `rollback`) for multi-row workflows. The notification outbox uses `SELECT ... FOR UPDATE SKIP LOCKED`, requiring MySQL 8-compatible behavior. Scheduled tasks are implemented in Node.js timers, not MySQL events.

## Data preservation

- The consolidated SQL retains all 206 rows present in the supplied export, preserving source IDs and values.
- Tables without INSERT statements remain empty. The supplied export has no customer or loan-application INSERT rows, so no customer/application records are fabricated.
- The SQL adds only defaults explicitly present in the application's original fresh-install script: four leave policies, five 2026 holidays, and fourteen lead SLA policies. They use `INSERT IGNORE` to avoid overwriting customized values if a rerun is attempted.
- Exported employee, candidate, audit, authentication/session, notification, and password-reset metadata records are included as supplied. Treat the SQL file as confidential personal data. Consider deleting expired auth sessions/OTP challenges before import only after an explicit data-retention decision; the generated SQL preserves source data as requested.

## Migration and import safety

`godaddy_complete.sql` is a clean-install script for a new, empty, dedicated database. It does not drop tables or databases. It creates all tables, loads supplied records, inserts the three documented default groups, then adds all 95 foreign keys with checks enabled so MySQL validates existing references. It is not an in-place schema-upgrade tool. For an existing live database, take a backup and perform a separately reviewed schema/data diff before deployment; do not import this clean-install file over live tables.

## Validation status

Static validation confirmed 59 table definitions, 95 foreign-key definitions, 26 export INSERT statements and no CREATE TRIGGER/PROCEDURE/FUNCTION/EVENT/VIEW or DEFINER clause in the generated SQL. A MySQL server was not available, so actual SQL import, FK enforcement and application query integration have not been runtime-tested. Use the validation queries at the end of `godaddy_complete.sql` and execute `SELECT VERSION(), @@version_comment;` on the target before deployment.
