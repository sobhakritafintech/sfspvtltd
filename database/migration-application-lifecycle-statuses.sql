-- Sobhakrita application lifecycle status expansion
-- Back up the database before applying. Existing status values are preserved.
-- Run once against the existing application database before deploying the updated portal.
ALTER TABLE applications
  MODIFY COLUMN status ENUM('Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Agreement Pending','Disbursal in Progress','Disbursed','Rejected','Withdrawn','Closed') NOT NULL DEFAULT 'Submitted';
