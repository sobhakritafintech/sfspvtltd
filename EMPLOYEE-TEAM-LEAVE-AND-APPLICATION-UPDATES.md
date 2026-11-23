# Employee, application and document workflow update

## Features
- Employee Profile icon contains Profile and Sign out; the old Back to website side-menu action is removed.
- Employee navigation includes Team (same-team roster and reporting chart) and Leave.
- Leave requests are routed to the configured manager. Managers can approve or reject pending requests with an optional note.
- Employee notifications include application assignments/status changes and leave request updates.
- Employee-created applications are assigned to the creating employee. The new application form takes customer name, mobile and optional email as text fields; it does not assign a lender during submission.
- Lenders are read from the database. Initial lender seed names are sourced from the partner logos shown in `index.html`. Lender assignment remains available from the submitted application detail view.
- Customer, employee and admin application detail pages have an eligible-document checklist with an upload action for each item. Uploads are restricted to authorized application participants and PDF/JPG/PNG up to 8 MB.
- Consent checkbox text is kept in a wrapping, aligned layout.

## Existing database upgrade
1. Back up the database.
2. Run `database/migration-employee-team-leave-notifications-and-lenders.sql` once. It adds team/job-title/manager fields, leave request and employee notification tables, and seeds the lender directory.
3. In the admin portal, set Team, Job title and Reporting manager for existing employees using each row’s **Save team** form, or create new employees with those fields filled in. A leave request cannot be routed until the employee has a manager assigned.
4. Restart the Node.js server and hard-refresh the portal pages (Ctrl+F5).

For a brand-new database, `database/schema-fresh-install.sql` now includes the additional columns/tables and initial lender seed. Do not run the migration on a fresh database after using the updated fresh-install schema, because the migration adds columns that already exist.

## Validation
- `node --check portal/portal.js`
- `node --check node-api.js`
- Static tests cover the new team, leave, notification, document and lender behaviors.
- Full database integration tests require installing `package.json` dependencies and configuring a test database.

## Employee profiles and performance reporting

1. Back up the MySQL database first.
2. After applying `database/migration-employee-team-leave-notifications-and-lenders.sql` to an existing database, run `database/migration-employee-profile-performance.sql` once. Do not run either migration on a database freshly created from the updated `database/schema-fresh-install.sql`, because the fresh schema already contains these fields.
3. Admins can enter employee code, employment type, date of joining, ESIC number and UAN/PF number when creating a team member, and can update these in the Team Members table later. The employee Profile page displays these employment details as read-only. Employees can edit their own profile photo, contact details, biography, date of birth, address and emergency contact.
4. The employee and admin dashboards include a performance chart with Week/Month grouping and optional From/To filters. Assignment counts come from recorded assignment events; processed counts come from recorded status changes beyond Submitted/Assigned. Historical charts only include activity captured in `application_history`.
5. After updating the project, restart the Node.js server and hard-refresh the browser so the new portal asset version is loaded.
