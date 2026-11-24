# Latest portal UX refinements

## Changes
- Redesigned the employee profile modal with an identity header, employee initials avatar, role/status/location badges, clearer tabs, accessible selected-tab state, and cleaner detail cards.
- Enhanced Request Analytics with a status distribution chart and a six-month request-volume chart. The charts refresh with the active search, date, branch, region, and status filters.
- Added the missing Waiting for Customer status filter and counted both Resolved and Closed in the resolved/closed KPI.
- Fixed the Managing Director Leave Approvals page crash by binding optional filters only when the controls exist.
- Added a full-year calendar grid to the Managing Director Holiday Calendar while retaining the accessible holiday table.
- Redesigned Account Access & Recovery with a focused search card, security reassurance, clearer empty states, and polished results table.
- Fixed the Add Lender action so it appears in the Lender Directory header.
- Removed the redundant Application Processing section from the administrator navigation.

## Validation
- `node --check portal/portal.js` passed.
- Full `npm test` suite passed.
- ZIP integrity checked after packaging.
- No database migration is required for these frontend/API-client changes.

No live database was modified and no live browser session was available for visual verification.
