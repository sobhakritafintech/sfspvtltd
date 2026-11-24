# Business Performance & Monthly Targets — Deployment

## What this update adds

- Fixes the Managing Director Leave Approvals page by guarding optional HR-only forms before assigning `onsubmit` handlers.
- Adds a Business Performance navigation group with separate Individual Performance, Branch Performance, and Regional Performance dashboards.
- Adds monthly target creation and revision for employee, branch, and region scopes, with server-side role and organizational-scope validation.
- Shows target progress using green (100% or more), amber (70–99%), red (below 70%), and a separate neutral state when no target is configured.
- Adds a business-value summary to Executive Overview and Application Analytics.
- Adds optional monthly target entry while the Managing Director creates a branch or region, plus Set Target and Edit Details actions in the Branch/Region directories.
- Adds branch and region update endpoints for authorized company leadership.

## Business value definition

Business achieved is calculated from applications whose current status is `Disbursed`, using the `loanAmount` value in `applications.payload_json`, grouped by the application `updated_at` month and the assigned employee's current branch and region. This is a consistent initial measure; it is not a substitute for an accounting ledger. If the company wants business credited by actual disbursement date, partial disbursements, or lender-confirmed disbursed amounts, the application schema should store those values explicitly.

## Deployment

1. Back up the database and current project.
2. Deploy the project ZIP while preserving the existing `.env`, database contents, and `private-storage`.
3. Run `database/migration-business-performance-targets.sql` once, after the organization/branch migrations.
4. Restart the Node.js application.
5. Sign in as Managing Director and verify Leave Approvals, Executive Overview, Application Analytics, all three Performance dashboards, Branch Directory and Region Directory.
6. Set targets for a test month and verify the achievement status. Existing disbursed applications with no `loanAmount` in `payload_json` will contribute zero.

## Permissions

- Managing Director / admin: view and set employee, branch, and region targets; edit branch and region details.
- Regional Manager: view own region and branches, set targets for employees/branches in that region and for their region.
- Branch Manager: view own branch and employees, set targets for own employees and own branch.
- Employee: view individual performance only; cannot set targets.

## Validation performed

- `node --check node-api.js` passed.
- `node --check portal/portal.js` passed.
- Full `npm test` suite passed, including business-performance target source checks.
- ZIP archive integrity checked after packaging.
- `.env` and `private-storage` contents compared with the source ZIP and preserved unchanged.

The SQL migration has not been run against the live database as part of this packaging step.
