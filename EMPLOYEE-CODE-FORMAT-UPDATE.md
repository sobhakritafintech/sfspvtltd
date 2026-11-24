# Employee code format update

- Format: `SFS` + three-digit branch number + three-digit employee sequence.
- Example: `SFS001001` = branch `001`, employee `001`.
- The migration creates a canonical Chittoor branch if it does not exist and assigns it branch number `001`. Other existing branches receive stable numbers in the order established by the one-time migration.
- Branchless / company-wide employees use branch prefix `000` (for example, `SFS000001`).
- Codes are generated server-side during both the Organization Management and legacy Add Team Member flows. The browser cannot choose or overwrite the code.
- Sequence allocation is transaction-protected and branch-scoped. A branch supports up to 999 codes in this six-digit format; the API returns a clear error if that capacity is reached.

## Database rollout

1. Back up the database.
2. Run `database/migration-employee-code-format.sql` after `database/migration-organization-roles-and-branches.sql`.
3. If the four sample organization accounts already exist, optionally run `database/sample-employee-code-assignments.sql` to assign the example codes and associate Karthik's sample account with Chittoor.
4. Restart/redeploy the Node.js application.

Do not rerun the original sample employee INSERT script if those accounts have already been created. The assignment script updates only the four exact sample email addresses and does not reset passwords.
