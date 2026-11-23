# Employee compensation and HR document library update

## Included
- Added an employee **My Pay** panel showing annual CTC, monthly CTC, effective date and revision note.
- Added an administrator form to record employee CTC changes. Every save appends a dated compensation-history record; previous revisions remain stored.
- Added an employee **Document library** under Employment for HR letters, experience letters, hike letters, Form 16, Form 12B, appointment letters and other applicable documents.
- Administrators can upload a PDF/JPG/PNG, select the employee, document type and title. Files are stored in private storage, not public web directories.
- Employees can download only documents assigned to their own employee ID. Admin upload creates an in-app employee notification and attempts an email notification.
- Payslip comparison opens a separate window and presents components in a table, with one column per selected month.
- Replaced download and print glyphs with aligned inline SVG icons; refined period controls to look like compact links/pills.
- Removed resignation/offboarding content and handlers from **My Time**. The separate **Exit Formalities** page and offboarding backend remain available.

## Database deployment
Back up the database, then run `database/migration-employee-compensation-and-hr-documents.sql` once on the existing database. Do not rerun prior migrations or import `schema-fresh-install.sql` into production. No existing payout records are changed.

## Validation
- `node --check node-api.js`
- `node --check portal/portal.js`
- `node tests/employee-payslip-selection.test.js`
- `node tests/employee-organization-chart.test.js`
- `node tests/employee-hr-pages.test.js`
- `node tests/employee-resignation-offboarding.test.js`
- `node tests/employee-compensation-documents.test.js`

Live upload/download, notification email delivery, and SQL migration execution still require verification in staging with the configured database and SMTP service.
