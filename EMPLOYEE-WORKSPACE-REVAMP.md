# Employee workspace refresh

- Reworked the employee dashboard into a partner-style workspace inspired by the supplied reference screenshots.
- Added lead-focused dashboard metrics and follow-up cards using the employee's assigned application records.
- Reorganized employee navigation into Overview, Leads, Workspace, and Account groups.
- Renamed employee-facing navigation and search terminology to Leads / Search leads / Add a lead while retaining the existing application and customer database/API model.
- Applied a light, clean sidebar and content treatment consistently across employee portal pages; responsive layouts are included.
- Existing employee workflows (lead detail, assignment scope, team, leave, payout, support, profile, documents) remain wired to their existing views and API actions.

Validation:
- `node --check portal/portal.js`
- Employee portal regression tests: 5 passed.
