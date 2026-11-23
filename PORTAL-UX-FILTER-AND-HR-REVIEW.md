# Portal UX refinement and HR workflow review

## Implemented in this update
- Replaced plain View/Remove document hyperlinks with compact, visually distinct button treatments while retaining the existing authorization and accepted-document protection rules.
- Refined the employee people-structure tree with clearer manager/report cards, a visual reporting spine, aligned levels, avatar emphasis and responsive spacing.
- Replaced verbose application filter wording with compact Status: Any / Status: Active labels and added category plus submitted-from/submitted-to filters.
- Added search, status and date filters to Support requests / Enquiries.
- Added Enquiries to the customer left navigation, using the existing customer-owned query workflow.
- Added table-cell border alignment rules to avoid interrupted row separators.
- Updated portal asset cache versions to 20261122b.

## Notification finding
The document-request API already calls the customer in-app notification helper when a staff member requests a document. The helper logs failures and does not fail the request itself. This source-level path exists, but delivery still needs verification against the live database, notification polling and an authenticated customer session. A mocked test cannot prove a real notification was delivered. If the user still does not receive it, capture the request ID and inspect server logs for `notification.customer.failed`, then verify the notification row and customer notification fetch.

## Employee resignation workflow — not activated in this package
The requested resignation and cancellation lifecycle is a consequential HR workflow and is not safe to implement as a cosmetic-only form. It needs an explicit manager relationship/authorization rule, durable exit-request and cancellation records, manager decision notifications, application reassignment history, and a scheduled offboarding job. The requested 24-hour user deletion also needs a retention decision: deleting an employee record can break audit trails and historical application ownership. Recommended implementation is to deactivate/anonymize the login identity after the 24-hour grace period while retaining a non-login staff reference in immutable application assignment history. No employee data is deleted and no resignation action is exposed in this release.

## Validation
- `node --check portal/portal.js` passed.
- Static/regression tests passed through document multipart tests, including customer portal UX, employee team/leave/notifications, org chart, employee profile, lead search, HR pages, enquiry workflow and partner/profile navigation.
- The full `npm test` run could not complete because dependencies were not installed in the runtime (`mysql2/promise` missing); `npm ci` did not complete before the environment timeout. Live browser, database, and notification delivery tests were not run.
