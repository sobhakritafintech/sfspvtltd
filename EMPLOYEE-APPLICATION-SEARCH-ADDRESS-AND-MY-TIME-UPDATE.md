# Employee portal search, application form, address directory and navigation update

## Changes

- Employee application search now supports application reference, numeric application ID, customer name, PAN, Aadhaar and mobile/email identifiers. PAN/Aadhaar lookup uses the encrypted applicant payload on the server; those values are not returned in search results. Employee searches are limited to applications assigned to that employee; administrators can search all records.
- Existing customer suggestions on loan application creation now use the applicant full-name field rather than a separate duplicate customer-name field. Loan applications use the same mobile/email fields as applicant details. Insurance still has its own customer contact fields because it has no equivalent applicant section.
- Customer-profile API errors show the returned server message and request ID where available. The backend's unknown-action response names the unrecognized action and advises checking that `node-api.js` and `portal.js` are from the same release. This helps identify an old Node server or mismatched local files.
- Native form validation messages are rendered beside each invalid field, including the DOB/age rule, rather than relying only on a red outline.
- Shared address controls populate state/UT, district, mandal/taluk, PIN code and village/town through the open LGD directory API and India Post public PIN API. If an external directory is unavailable or an item is missing, manual fallback is available. Application address data is included in the encrypted application payload; employee profile district/mandal are persisted separately.
- Copy-reference controls are neutral icon-only buttons instead of filled orange boxes.
- Employee dashboard workload cards link into filtered application lists. Main navigation is ordered Dashboard, Applications, Search applications, My Time, My Organisation, Support requests, Payouts.
- The My Time page includes leave balance, the year calendar, request history and cancellation of pending leave. Cancelled pending leave is excluded from reserved leave days after refresh.
- Removed the obsolete public first-administrator setup page; first-admin creation remains a trusted Node.js CLI operation.
- Date inputs have consistent sizing, focus states and a clearer calendar affordance while retaining the browser's native date picker.

## Database migration required

Before using the updated employee profile address fields, back up the `sobhakrita` database and run this non-destructive migration once in MySQL Workbench:

`database/migration-employee-address-district-mandal.sql`

It adds `district` and `mandal` to `employees` only if they do not already exist. It does not delete or rewrite employee records. No migration is needed for application search or customer suggestions. If you extract the ZIP over an existing folder rather than into a clean folder, manually delete the obsolete `portal/setup-admin.html` file if it is still present; ZIP extraction does not remove old files automatically.

## Validation performed

Passed syntax checks for `node-api.js` and `portal/portal.js`, plus static regression tests for employee application search, customer portal UX, employee HR pages, leave/team workflows, organization chart, employee profile/performance, public enquiry/application workflow, partner/profile menu and account architecture.

The full `npm test` command reached the database integration tests but stopped because `mysql2/promise` was not installed in this working environment. Install dependencies locally with `npm ci` and rerun `npm test`. Live MySQL, external address API availability and browser end-to-end behavior have not been verified here.
