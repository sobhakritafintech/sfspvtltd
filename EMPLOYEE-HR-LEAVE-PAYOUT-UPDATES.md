# Employee HR pages: Leave, Team and Payouts

## What changed
- Fixed Leave navigation for deployments using `api/portal.php` as well as the Node API. The PHP portal previously did not recognize the `leave-requests` action and returned `Unknown portal action.`
- Restyled the Leave page with four summary cards, request history, status filtering, a focused Apply for Leave form, and a manager approval table.
- Added a Payout page for employees to view their own payout records and for administrators to record payouts for active employees.
- Added Team and performance API compatibility for PHP-hosted deployments.
- Added profile GET/update compatibility for employee personal information fields in the PHP portal.
- Added responsive HR dashboard styling inspired by the supplied Dribbble reference: dark text, airy spacing, soft pastel metric cards, clear status pills, and readable tables.

## Database changes for an existing database
Back up the database first. If the previous employee team/leave migration and profile migration have already been applied, run only:

`database/migration-employee-payouts.sql`

This creates `employee_payouts`. It stores pay-period labels, gross/deduction/net amounts, payment date, status and an optional payment reference. It deliberately does not store bank account details.

If not already applied, the existing database also needs these earlier migrations, in order:
1. `database/migration-employee-team-leave-notifications-and-lenders.sql`
2. `database/migration-employee-profile-performance.sql`
3. `database/migration-employee-payouts.sql`

Do not run the ALTER migrations on a fresh database created from `database/schema-fresh-install.sql`; that schema includes the employee profile, team/leave, and payout tables already.

## Access rules
- Employees can see only their own payout entries.
- Administrators can view employee payout records and create new entries.
- An employee's manager is required before leave requests can be submitted.
- ESIC/UAN and other employment identifiers should be treated as confidential employee data.

## Validation
Run `npm ci`, then `npm test` with your local MySQL configuration. Static JS checks and the new employee HR pages regression test are included. Database integration tests need a configured database to run.
