const fs = require('fs');
const path = require('path');
const assert = require('assert');
const js = fs.readFileSync(path.join(__dirname, '..', 'portal', 'portal.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'portal', 'portal.css'), 'utf8');

assert(js.includes('Request volume by month') && js.includes('Request trend'), 'Request Analytics should include monthly volume and trend charts');
assert(js.includes('Request status mix') && js.includes('Request health indicators'), 'Request Analytics should include status mix and workflow indicators');
assert(js.includes('id="requestAnalyticsCharts"') && js.includes("chartHost.innerHTML=requestAnalyticsCharts(visible)"), 'Request Analytics charts should refresh with active filters');
assert(js.includes('!isCustomer && !isRequestAnalytics'), 'New request action should be hidden on Request Analytics');
assert(js.includes('<th>Reference</th><th>Subject</th><th>Application</th><th>Status</th><th>Updated</th>'), 'Request Analytics table should not contain an Action column');
assert(!js.includes('class="portal-employee-name-link" data-view-employee='), 'Employee names should not be clickable profile links');
assert(js.includes('class="portal-employee-directory-name"') && js.includes('>View details</button>'), 'Employee Directory should keep the View details action');
assert(js.includes('Company holiday') && js.includes('Sunday / weekend') && js.includes('Second Saturday') && js.includes('Regular working day'), 'Holiday Calendar should show a complete legend');
assert(js.includes('portal-performance-filter-panel') && js.includes('REFINE YOUR VIEW') && js.includes('name="regionId"') && js.includes('name="branchId"') && js.includes('name="employeeId"'), 'Business Performance filters should use the refreshed grouped layout');
assert(css.includes('.portal-request-volume-chart') && css.includes('.portal-performance-filter-group') && css.includes('.portal-performance-filter-actions'), 'New analytics and filter layouts should have responsive styling');

assert(js.includes('updateScopeFields') && js.includes("hidden=scope==='region'") && js.includes("hidden=scope==='region'||scope==='branch'"), 'Business Performance filters should follow the selected organisational level');
assert(js.includes('renderBusinessPerformanceDashboard(content,period,selected)'), 'Applying Business Performance filters should preserve selected scope and hierarchy values');
assert(js.includes('Target status distribution') && js.includes('Target vs. disbursed') && js.includes('id="performanceComparisonChart"'), 'Business Performance should provide a four-chart analytics dashboard');
assert(js.includes('Targets configured') && js.includes('data-performance-filter="region"') && js.includes('data-performance-filter="branch"') && js.includes('data-performance-filter="employee"'), 'Business Performance should include target coverage and individually controlled hierarchy filters');
assert(css.includes('.portal-performance-analytics-grid') && css.includes('.portal-performance-comparison-row') && css.includes('#performanceMetrics{grid-template-columns:repeat(4'), 'Business Performance analytics layout should use responsive four-metric and four-chart styling');
assert(js.includes('portal-donut-chart') && js.includes('portal-health-donut') && js.includes('portal-performance-dual-track') && js.includes('portal-comparison-ring'), 'Business Performance should render polished donut, ranked comparison and achievement charts');
assert(css.includes('.portal-donut-layout') && css.includes('.portal-donut-legend') && css.includes('.portal-comparison-insight') && css.includes('.portal-chart-empty'), 'Business Performance visualisations should have responsive chart layouts, legends and intentional empty states');
console.log('Analytics and dashboard UI polish checks passed.');
