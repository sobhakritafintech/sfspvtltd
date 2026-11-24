# Sobhakrita — Unified Analytics Visualisation Update

## UX approach
- Use a consistent chart-card design language across Application Analytics, Request Analytics, Executive/Business Overview and Business Performance: restrained surfaces, clear headings, concise subtitles, legends and responsive grids.
- Keep chart type aligned to the question rather than using pie charts everywhere.

## Business Overview
- Added employee contribution doughnut chart with a labelled legend and an “Other employees” segment when the employee list exceeds the displayed top contributors.
- Added employee target-health doughnut chart for target met, needs attention, below target and target not set.
- Added ranked achievement comparisons for employees, branches and regions, each comparing monthly target with disbursed business and displaying the achievement status.
- Added a note clarifying that employee, branch and regional values are overlapping organisational roll-ups and must not be summed together.
- Kept all monetary charts scoped to the current reporting month because this endpoint provides current-period totals, not a historical monthly series. No historical trend is fabricated.

## Existing analytics retained and styled consistently
- Application Analytics retains monthly stacked outcomes, submission trend, portfolio mix and outcome indicators.
- Request Analytics retains monthly volume, trend, status mix and request-health indicators; its charts continue to recalculate when filters change.
- Business Performance retains the ranked target-attainment comparison, organisational business mix, target-health doughnut and target-vs-disbursed comparison.

## Validation performed
- `node --check portal/portal.js` passed.
- Full `npm test` suite passed, including the new business-overview chart regression test.
- Archive integrity and protected-file preservation checks were performed before delivery.
- No database migration was added or required.
- Live-browser visual testing was not performed.
