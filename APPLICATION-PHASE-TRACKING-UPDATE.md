# Application phase tracking update

## Enquiry page
- Replaced the floating travelling dot with a subtle sequential icon pulse that remains aligned at different text heights and viewport widths.
- Draws connectors between milestones only; the final connector stops at the money milestone and no line is rendered after it.
- The final milestone uses the ₹ symbol and a green completion treatment.
- Respects `prefers-reduced-motion`.
- Keeps the public enquiry sequence at four milestones and does not add a fee milestone.

## Customer application overview
- Updated the customer-facing tracker to show Submitted, In Progress, Processing, Forwarded to lender, With bank, Decision, and Disbursed.
- Each phase has a short plain-language explanation. Completed steps are green, the current phase is highlighted, and future steps remain muted grey.
- Existing legacy statuses (such as Assigned, Under Review, Documents Required, Awaiting Customer, and Verification) map to the closest matching milestone for backward compatibility.

## Staff workflow statuses
- Added In Progress, Processing, Forwarded to Lender, and With Bank to the allowed application workflow and staff status selector.
- Added guarded status transitions in `node-api.js`; existing statuses remain accepted.
- The tracker reflects the saved application status; staff must set the explicit lender hand-off statuses when those events actually occur.

## Deployment and testing
- Updated static asset query versions to avoid stale browser-cached CSS/JavaScript.
- No database migration is required for these status labels if the existing `applications.status` column is a VARCHAR/text column. Confirm the actual schema before deploying.
- `node --check portal/portal.js` and `node --check node-api.js` pass. Static UX/workflow tests pass. The full `npm test` suite was blocked at an integration test because `mysql2/promise` is not installed in the working environment; install project dependencies with `npm ci` and rerun before production deployment.
