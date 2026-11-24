# Organization roles, branch access and employee management

## Changes in this build
- Removes Team Manager as an organizational designation. Branch Managers manage their assigned branch and report directly to Regional Managers (or company leadership where no regional layer exists).
- Adds business designation, region, branch and employment status fields without replacing the existing authentication account role (`employee` / `admin`). This preserves existing sign-in and session behavior.
- Adds region and branch records, employee organization audit history, a People & Branches portal page, scoped staff directory, employee creation, reporting-line assignment, designation updates, deactivation/reactivation, an in-scope Branch Work Queue with reassignment, and read-only cross-branch lead visibility.
- Branch Managers can view only staff in their branch plus themselves in the directory. Regional Managers can view staff in their region plus themselves. HR and company leadership can view the full employee directory.
- HR can create employee-level accounts; only company leadership can create or assign the Managing Director designation. Designation changes are server-authorized; browser controls are not the security boundary.
- Deactivation revokes active employee/admin sessions. Employment changes require a reason and are written to `organization_audit_log` and the existing audit log.
- Cross-branch lead listing omits customer name, phone, email, KYC, documents and write actions.
- Leave review now explicitly prevents self-approval.
- Google Identity Services sign-in/signup button host is rectangular, responsive and uses neutral/blue focus styling rather than the peach outline; iframe clipping/triangle layout is addressed.

## Deployment order
1. Back up the live database and retain the existing `.env`, private configuration, database records and `private-storage` unchanged.
2. Deploy the updated application files.
3. Run `database/migration-organization-roles-and-branches.sql` once against the existing application database. It is additive and does not drop tables.
4. For a test environment only, run `database/sample-organization-employees.sql` once after the migration. It inserts the four requested test accounts and creates a Central Region/Main Branch sample structure.
5. Sign in with the temporary password documented at the top of the sample SQL. All seeded accounts require a password change. Change the password immediately; do not use these sample credentials in production.
6. Test role scopes and employee lifecycle using the workbook `Sobhakrita_Organization_Roles_Test_Plan.xlsx`.

## Role and access model
The database `role` field continues to determine the existing portal surface (`admin` versus `employee`). The `designation` field determines business responsibilities and the new organization page's scoped access. Do not set every manager or HR user to `admin`; doing so would grant legacy administrator functions. Only the Managing Director seed account uses `admin` in this sample because the existing portal has an administrator-only shell. HR, Regional Manager and Branch Manager use the employee portal and receive only the organization-management API permissions granted by their designation.

## Known boundaries / follow-up before production
- The new People & Branches page and cross-branch lead endpoint are implemented, but full company workflow approval queues for hiring, termination, salary changes, transfers, acting-manager delegation, and multi-step finance maker-checker are not fully implemented by this change. Existing HR/payroll/leave features remain in place; use the attached test plan to track these as requirements where applicable.
- Branch-level assignment is restricted to applications already assigned to a member of the manager's branch/region. Unassigned applications must first be allocated by company leadership because the current application schema does not identify a branch for an unassigned lead.
- Existing business data must be reviewed after migration. The migration maps legacy `job_title` values to designations conservatively; validate and correct mappings before enabling users.
- Do not run `database/schema-fresh-install.sql` on a live database; it is destructive.

## Validation performed on this source bundle
- `node --check node-api.js`: passed.
- `node --check portal/portal.js`: passed.
- `node tests/organization-role-access.test.js`: passed.
- `node tests/auth-notification-system.test.js`: passed after updating its stale assertion to expect the intended standard rectangular Google button.
- Full `npm test`: passed (all configured Node.js tests).
- A live browser/DB end-to-end run was not performed in this environment. Apply the migration to a disposable test database and execute the attached workbook before production deployment.
