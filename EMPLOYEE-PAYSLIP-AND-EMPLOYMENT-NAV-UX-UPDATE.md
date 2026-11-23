# Employee payslip and employment navigation UX update

## Changes
- Added an Employment section to the employee sidebar with **My employment** and **Exit formalities**. My employment reuses the existing employee profile/employment details view; exit formalities remains the existing resignation request and manager approval workflow.
- Added a small pending-actions count badge beside the employee/customer Pending actions navigation item when open actions exist. The badge is omitted when the count is zero. Counts are fetched from the existing pending-actions API.
- Reworked employee payslip selection: every payout row has a checkbox; the Compare payslips action appears only when exactly two rows are selected.
- Replaced the month comparison dropdowns with a side-by-side comparison of the two selected payroll records.
- Replaced the download-range controls with a Download Payslip(s) dialog containing the period presets (selected month, last six months, current year, custom dates) and PDF, Excel (.xlsx), and Word (.doc) formats.
- Added Download and Print controls at the top-right of the employee payroll table. Download asks only for a format. Print opens the browser's normal print dialog in a clean print view.
- Added server-side XLSX workbook output and Word-compatible DOC output for the payslip export endpoint. Multi-month PDF exports are delivered as a ZIP containing one PDF per month; a single-month PDF downloads directly.
- Updated portal asset cache versions to avoid stale browser JavaScript/CSS.

## Database / migration
No database schema changes were made for this UX update. Do **not** rerun the resignation/offboarding SQL migration for these changes.

## Verification
- `node --check portal/portal.js` passed.
- `node --check node-api.js` passed.
- `node tests/employee-payslip-selection.test.js` passed.
- `node tests/employee-resignation-offboarding.test.js` passed.
- `node tests/employee-hr-pages.test.js` passed.
- `node tests/portal-reciprocal-documents-payslips.test.js` passed.
- Live payroll export download, browser print behavior, and live pending-action counts still require verification against the deployed database/browser session.
