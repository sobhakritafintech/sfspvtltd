# Portal document communication, KYC, Exit Formalities, payslips and organisation UI update

## Included in this release

### Requested documents and two-way communication
- Customer Pending actions page lists document requests in Requested/Rejected states and provides an upload control for each request.
- Employee Pending actions page lists requested documents awaiting customer upload and uploaded/rejected documents requiring employee follow-up/review.
- Requested-document uploads create an in-app notification for the other party and attempt an email to the assigned employee/customer.
- Additional application document uploads create reciprocal in-app notifications and attempt reciprocal email.
- Support/enquiry message replies notify and email the other side. Support status updates email the customer.
- Document review decisions notify and email the customer.
- Email is sent only when `SMTP_PASSWORD` is configured and the SMTP settings in `config.js` are valid. Email send failures are logged; they do not roll back a successful document upload or message.

### KYC
- Saved Aadhaar and PAN reference values remain masked by default.
- Show/hide and copy controls are available beside each number.
- KYC disclaimer remains clear that verification is not performed on this page.

### Exit Formalities
- Employee left navigation has a dedicated Exit Formalities entry, separate from My Time.
- The page supports employee resignation submission, manager date approval, cancellation requests and manager cancellation decisions.
- The matching `exit-requests` action is present in `node-api.js`. Deploy the matching `node-api.js` and portal assets together; do not deploy only `portal.js`.
- All portal HTML files use cache version `20261122e` to avoid retaining the previous JavaScript bundle.

### Payslips
- Employees can select a month, compare two available payroll months, and download the selected month as PDF.
- Range downloads are available as ZIP files for last 6 months, current year, or a custom date range.
- Each PDF is generated from the employee's existing `employee_payouts` record and identifies itself as a record-based payslip, not bank-transfer confirmation.
- This is not an automatic salary calculation engine. Administrators must first record the month's gross amount, deductions, net amount and status using the existing payout record workflow. No PF, ESI, TDS, allowance or attendance calculations are invented.

### Organisation chart
- People structure uses the available `manager_id` relationships to render nested reporting levels, with an updated card, connector, spacing, responsive and directory treatment.

## Deployment
1. Back up the production database and current portal files.
2. Deploy the complete project release, including `node-api.js`, `server.js`, `config.js`, `portal/portal.js`, `portal/portal.css`, and all three portal HTML files.
3. Install production dependencies with `npm ci` in the application directory.
4. Set `SMTP_PASSWORD` in the server environment to the password for the configured SMTP mailbox in `config.js`.
5. Keep the existing resignation/offboarding migration from `database/migration-employee-resignation-offboarding.sql` applied. No additional SQL migration is required for these UI, notification, pending-action and payslip changes; they use existing document, notification, query and payout tables.
6. Restart the Node application and verify the deployed release. If the portal still reports `Unknown portal action: exit-requests`, the server is still running an older `node-api.js` or a different Node application process; confirm the process working directory and restart the correct service.

## QA status
- `node --check node-api.js` passed.
- `node --check portal/portal.js` passed.
- Targeted tests passed: customer portal UX, employee team/leave/notifications, resignation/offboarding source checks, organisation chart, KYC reference details, employee HR pages, document multipart upload, support/enquiry workflow, reciprocal document/payslip source checks and partner/profile navigation.
- A generated sample PDF was recognised as a one-page PDF and the sample ZIP passed `unzip -t`.
- Full integration testing against the production MySQL database and SMTP mailbox has not been performed in this environment. The full test suite remains blocked here because the local `mysql2/promise` and `nodemailer` packages are not installed; install dependencies with `npm ci` before running the complete suite.
