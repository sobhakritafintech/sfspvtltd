# Employee Application Customer Suggestions and Duplicate Loan Warning

## Changes
- Employee and admin application forms show optional customer suggestions while typing a customer's name, mobile number, or email.
- Selecting a suggestion loads the existing customer record and fills customer name, mobile, email, and saved applicant basics from the latest loan application when available.
- Loan type, requested amount, and loan-specific fields are not prefilled.
- Staff can ignore suggestions and continue entering a new customer.
- Before a loan application is saved, the API checks for an existing open loan application for the same customer, loan type, and requested amount. Terminal statuses (`Disbursed`, `Rejected`, `Withdrawn`, `Closed`) are excluded.
- If a match exists, the UI displays its application reference and status and asks for confirmation. Confirming submits with an explicit confirmation flag. Dismissing clears the form and does not create an application.
- Duplicate checking and customer selection are enforced by the authenticated API, not only by client-side UI.

## Files changed
- `node-api.js`
- `portal/portal.js`
- `portal/portal.css`
- `portal/employee.html`
- `portal/admin.html`
- `tests/employee-customer-application-search.test.js`

## Database and security
- No database migration is required; existing `customers`, `applications`, and encrypted application payloads are used.
- The customer profile endpoint is restricted to authenticated employee/admin users.
- Saved applicant details are read from the most recent loan application and only basic applicant fields are returned; loan-specific fields are excluded.
- Existing encrypted PAN/Aadhaar values may be prefilled into the staff application form from the previously stored encrypted record. These values remain subject to the application's existing encryption-at-rest implementation.

## Validation
Passed `node --check` for `node-api.js` and `portal/portal.js`, plus targeted regression tests for employee customer search/submission, customer portal UX, application/enquiry workflow, employee HR pages, team/leave workflow, organisation chart, and account architecture. Live MySQL integration was not run in this build environment.


## Follow-up portal usability update (21 Nov 2026)
- Expanded staff application search to application ID/reference, customer name, mobile, PAN and Aadhaar; PAN/Aadhaar matching is performed server-side against encrypted application payloads and identifiers are not returned in result rows.
- Improved unknown-action errors and inline form validation feedback.
- Added Indian state/district/sub-district cascading address controls using the open LGD-derived API, with India Post PIN lookup and a manual fallback when external services are unavailable.
- Simplified staff loan submission by using applicant mobile/email instead of duplicating customer contact fields.
- Styled the copy control as a neutral icon, refined date inputs, and made dashboard workload metrics filter the application list.
- Renamed Team/Leave navigation to My Organisation/My Time, added annual leave balance estimates, a year calendar, and pending-leave cancellation.
- Existing database upgrade: run `database/migration-my-time-cancelled-leave.sql` in MySQL Workbench before using pending leave cancellation.
- Leave quotas currently use configurable-in-code policy defaults (Casual 12, Sick 12, Earned 15 days; Unpaid not capped). Confirm company policy before relying on these numbers. Holiday list currently includes five fixed national dates; company and regional holidays need configuration.
