# Employee Portal / Executive Dashboard Revamp

## Included
- Executive dashboard filters for region, branch, application status, and submission date range. The same filters scope KPI cards, monthly/weekly trend queries, charts, and the application overview.
- Executive charts: stacked monthly bars, monthly trend line, portfolio donut, and outcome percentage indicators.
- Application overview search plus CSV (Excel-compatible) download and print-to-PDF.
- Employee directory now uses read-only rows by default, with explicit Edit controls; designation and team use dropdowns. Employee creation is a separate page.
- Separate Branch Management and Region Management pages with role-gated creation and deactivation checks. Branch numbers are assigned by the API.
- Payroll is not shown until an employee is searched. Payout records can be edited with audit history.
- Lender directory and Add Lender are separate views. Leave Policy & Holidays is separated from leave requests in navigation.
- Promotion workflow supports Branch Manager request, Regional Manager review, Managing Director final decision, effective-date update, optional CTC history entry, audit events, notifications, and a congratulatory email CC'ing the Regional Manager and Branch Manager.
- SMTP notification service supports CC/BCC recipients for promotion emails.

## Database migration
Run `database/migration-employee-promotion-workflow.sql` after `database/migration-organization-roles-and-branches.sql` and the existing employee-code/branch migration. Back up the database first.

## Export note
The application overview downloads a native `.xlsx` workbook using the same dashboard filters and search term. Print / Save as PDF opens a clean print view; select Save as PDF in the browser print dialog.

## Validation
Run `npm test`; `node --check node-api.js`; `node --check portal/portal.js`; and `node --check services/notification-service.js`. The SQL migration must be applied in the target database before the promotion workflow is used.
