# Employee resignation and offboarding workflow

## Included in this release

- Employees can submit a resignation request with a reason. The proposed last working day defaults to 60 days from the request date.
- The employee's reporting manager receives an in-app notification and can approve or reject the request. The manager can change the final working day before approval.
- After approval, the employee can request cancellation. The reporting manager can approve or reject the cancellation. An approved cancellation returns the request to `Cancelled`, keeps the employee active, and prevents scheduled offboarding.
- At the start of the day after the confirmed last working day, the scheduled offboarding runner transfers every application assigned to the exiting employee except terminal applications (`Approved`, `Disbursed`, `Rejected`, `Withdrawn`, `Closed`) to the reporting manager. The employee account is deactivated and active sessions are revoked in the same database transaction.
- Direct reports of an exiting manager are moved to the exiting manager's reporting manager so their reporting chain does not point to an inactive account.
- The manager receives an in-app summary notification and can redistribute transferred applications from the application detail page. Admins can also reassign applications to any active employee.
- Every reassignment is recorded in `application_assignment_history` and the existing application activity history. Customers receive an in-app notice that their advisor has changed.
- Twenty-four hours after the last working day has ended, the employee's password hash is replaced with an unusable random credential and the login email/phone are anonymised. The employee row, employee name, employee code, application records, assignment history, payroll references, and audit history are retained.
- The offboarding runner runs at server startup and every five minutes. It uses row locks and status checks so the same exit cannot be processed twice. Failed transactions are logged and can be retried on the next run.

## Database deployment

For an existing production database, take a database backup and run:

`database/migration-employee-resignation-offboarding.sql`

Do not import `schema-fresh-install.sql` into an existing production database; it is destructive. The fresh-install schema has also been updated to include the two new tables.

After applying the migration, deploy the updated Node.js service and portal assets together. The scheduled job is hosted inside the Node.js server process, so keep at least one server process running continuously. For multiple application server instances, the row-lock/idempotency checks prevent duplicate processing.

## QA status and operational notes

- `node --check node-api.js`, `node --check portal/portal.js`, and `node --check server.js` pass.
- Targeted employee HR, team/leave, organisation chart, profile, application-search, partner navigation, and new resignation/offboarding source checks pass.
- The complete `npm test` run reaches the database-backed tests but cannot continue in this build container because the project dependency `mysql2/promise` is not installed. No live MySQL migration, manager approval, notification delivery, or scheduled offboarding integration test was possible here.
- Apply the migration before enabling the updated portal. Then test with a non-production employee account and a test application before using the workflow for a real exit.
