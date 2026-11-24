# Sobhakrita — Performance and Target Planning Revamp

## What changed

- Consolidated Individual, Branch and Regional Performance into one **Business Performance** workspace with a month selector, scope selector, region, branch and employee filters.
- Added visual target-attainment bars, business-mix comparisons, target/achievement KPIs, a detail table and a visual status legend.
- The executive business-value summary now displays the top 10 employees, top 10 branches and top 10 regions, and its **Open Performance** action works for dynamically rendered content.
- Added a separate **Set / Revise Targets** page. The target register includes active records even when their target has not yet been set, and lets an authorised manager open a record to set or revise the amount.
- Target setup follows the hierarchy Region → Branch → Employee. A parent target must exist before child targets can be set. The server rejects allocations that exceed the parent target or the sum of sibling allocations. The UI shows current child allocations and unallocated parent amount.
- Inactive branches and regions cannot be edited from the directory; inactive records are excluded from target planning. Inactive employees cannot be edited from the directory and are excluded from target planning.
- Employee reporting structure is displayed as a nested tree under the employee, rather than a separate “All reportees” counter and flat list.
- Leave Approvals now has a clear empty state when there are no requests awaiting action.
- Escape closes organisation and employee-profile dialogs as well as the existing modal types.
- Added delegated navigation for dynamically rendered `button[data-view]` actions so the executive **Open Performance** CTA works reliably.

## Target allocation rules

1. Set the regional target for a month first.
2. Allocate branch targets within the regional target. The sum of branch targets cannot exceed the region target.
3. Allocate employee targets within the branch target. The sum of employee targets cannot exceed the branch target.
4. Reducing a parent target below existing child allocations is rejected with a message explaining which child allocations must be revised first.
5. Achievement is based on disbursed applications and the recorded loan amount, as in the existing business-performance implementation. It is an operational measure, not an accounting-ledger figure.

## Deployment

- No new database schema migration is introduced in this revision.
- The existing `database/migration-business-performance-targets.sql` must already have been applied for target storage to work. If it has not, back up the database and apply that migration after the organization/branch migrations.
- Replace the project files from this ZIP, preserving local configuration and data, then restart Node.js.
- Verify Executive Overview → Open Performance; try region/branch/employee filters; create targets in parent-to-child order; verify that an over-allocation is rejected; and confirm inactive branch/region edit actions are disabled.

## Validation

- `node --check node-api.js` passed.
- `node --check portal/portal.js` passed.
- Full `npm test` suite passed after updating the business-performance source test for the consolidated dashboard and separate target-planning page.
- ZIP integrity check passed.
- `.env` and existing `private-storage` contents were preserved byte-for-byte from the source project archive.

The SQL target-allocation behavior was validated through source checks and automated tests, not by executing it against a live database. The UI has not been visually verified in a running browser.
