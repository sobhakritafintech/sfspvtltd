# Employee and customer portal UX refinement — 22 November 2026

## Scope

This refinement is based on the supplied `sfspvtltd-updated.zip` project archive and the six visual references supplied in the conversation. Existing authentication, database records, HR workflow tables, application associations, payroll records and existing lender/DSA work are retained.

## Navigation and shell

- Employee navigation now uses the sections Personal, My Organisation, My Time, My Pay, and KYC & Security. Personal contains My Profile; Dashboard is grouped with My Organisation rather than Personal.
- Customer navigation no longer uses the generic Professional heading. It is grouped into Personal, My Applications, Support, Documents & KYC, and Account & Security.
- Admin navigation is grouped by Personal, My Organisation, My Time, My Pay, and Business Operations.
- Employee header actions align notification, profile/avatar and sign-out controls in the top-right utility area. The profile control opens My Profile and supports keyboard activation.
- Cache-busting asset versions were incremented for employee, customer and admin portal pages.

## My Pay and payslip

- The employee My Pay compensation panel is the first content section after the page heading. Earnings totals, paid/pending summary, salary insights and payout history follow it.
- The payslip preview, print view and generated PDF use a bordered four-column Earnings / Amount / Deductions / Amount table, with employee/pay-period metadata, net pay and signature areas.
- The existing payroll schema stores gross, deductions and net totals, not itemized Basic, HRA, PF, tax, worked-days or allowance components. The table therefore shows only the supported aggregate amounts and does not fabricate line-item values. Date of joining, designation and department are included where available; worked days are omitted because no attendance/worked-days field exists in the payout data model.
- No payroll data or schema migration is changed.

## Organisation chart

- The existing reporting hierarchy and recursive relationships are retained.
- The chart presentation is restyled to use coloured rounded people nodes, circular employee photos/initials and connected reporting lines, reflecting the supplied colourful tree reference.
- Directory mode, search and mobile overflow behavior remain available.

## Exit Formalities

- Employee resignation records now expose an expandable detail view with the original reason, manager, proposed/confirmed dates, manager note and cancellation history.
- A pending resignation can be withdrawn by its submitting employee. The new `withdraw-exit-request` action checks employee ownership and `Pending` status before changing it to `Cancelled`, and notifies the reporting manager.
- An already approved resignation continues to use the existing manager-reviewed cancellation process; the employee-facing action is labelled Request withdrawal and requires a reason.
- Existing approval, offboarding, application reassignment, audit and employee-retention behavior is preserved. No schema migration is required because `Cancelled` is already an allowed status.

## Files changed

- `portal/portal.js`
- `portal/portal.css`
- `portal/employee.html`
- `portal/customer.html`
- `portal/admin.html`
- `node-api.js`
- `package.json`
- `tests/customer-portal-ux.test.js`
- `tests/portal-enhancements.test.js`
- `tests/employee-workspace-ux.test.js` (new)

## Validation

- `node --check portal/portal.js`: passed.
- `node --check node-api.js`: passed.
- All test files except `tests/application-linked-actions.integration.test.js` passed when run individually, including the new employee workspace UX test.
- `npm test` runs through the suite but stops at the known pre-existing `application-linked-actions.integration.test.js` mock-database failure (`SELECT email FROM employees WHERE id=?`). The same failure was documented against the unmodified baseline in the previous implementation report.
- No live browser session, production database or live PDF download was available in this environment. Browser layout, actual PDF rendering in Chrome and live resignation withdrawal/notification behavior still require staging verification.

## Deployment notes

- No new SQL migration is required for this UX refinement.
- Deploy the changed portal and backend files together. Preserve `.env`, `private-storage`, uploaded documents and the existing database.
- Restart the Node service after deployment. Verify the employee and customer navigation, top-right controls, My Pay ordering, PDF/print output, organization tree, and resignation details/withdrawal using test accounts in staging before production rollout.
