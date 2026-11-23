-- Add the explicit successful-disbursal state used by customer application tracking.
-- Back up the database before applying this migration in production.
ALTER TABLE applications
  MODIFY COLUMN status ENUM(
    'Submitted',
    'Assigned',
    'Under Review',
    'Documents Required',
    'Awaiting Customer',
    'Verification',
    'On Hold',
    'Approved',
    'Disbursed',
    'Rejected',
    'Withdrawn',
    'Closed'
  ) NOT NULL DEFAULT 'Submitted';
