# Business Performance hierarchy and dashboard update

## Changes

- Business Performance filters now follow the selected view:
  - **Region:** show the Region selector only.
  - **Branch:** show Region and Branch selectors.
  - **Employee:** show Region, Branch, and Employee selectors.
  - **All performance:** keep all hierarchy selectors available for cross-level filtering.
- Applying filters preserves the selected view, region, branch, employee, and reporting month instead of resetting the hierarchy.
- Clear filters resets the view and hierarchy to the default state.
- Reworked Business Performance into an analytics-style dashboard with four KPI cards and four responsive visual panels: achievement by team, business by organisational level, target status distribution, and target vs. disbursed.
- Employee Directory names remain plain text; the **View details** button remains the explicit profile action.
- Added regression assertions for hierarchy-dependent filters, filter persistence, dashboard charts, and responsive layout.

## Validation

- `node --check portal/portal.js` passed.
- Full `npm test` suite passed.
- ZIP integrity checked after packaging.
- `.env` and files under `private-storage` were compared with the previous project archive and preserved unchanged.
- No database migration is required.
- No live-browser visual test or production database test was performed.
