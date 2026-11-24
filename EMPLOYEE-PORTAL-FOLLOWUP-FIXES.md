# Sobhakrita Employee Portal — Follow-up Changes

## Changes included

- Fixed the Managing Director / administrator Organisation Chart API access: `GET /api/portal?action=team` now returns the active company reporting structure for authorized executive users instead of incorrectly rejecting the admin role as a non-employee.
- Rendered a hierarchy-based company organisation chart for executive users.
- Rebuilt Employee Directory KPI cards as a responsive grid and added search plus region, branch and employment-status filters.
- Added an employee profile dialog with two tabs: Employment & Personal Details, and Reporting & Org Chart. The organisation tab shows the reporting chain and all downstream reportees.
- Kept existing employee records read-only until Edit is selected.
- Added Request Analytics with request-status metrics, status distribution, region/branch/date filters, clickable reference numbers, and a return button to Request Analytics.
- Made application references in Application Analytics open the application detail dialog with a Back action to Application Analytics.
- Removed the redundant Payroll & Payouts “Back to Executive Overview” button.
- Reshuffled navigation: Executive Overview, Application Analytics, Request Analytics, Organisation Chart, People Operations, Organisation & Locations, Leave & Attendance, Payroll & Rewards, Business Operations, My Lenders, and Account Administration.
- Moved Promotion Requests & Approvals under Payroll & Rewards.
- Added Change Password to Account Administration for admin users.
- Restricted leave-policy and holiday maintenance APIs to HR. The Managing Director sees leave approvals separately and has a read-only Holiday Calendar page with a holiday list.
- Kept HR Document Library restricted to HR.

## Executive dashboard vs analytics

Executive Overview remains as a concise company-level landing page with key indicators and shortcuts. Application Analytics and Request Analytics are the detailed operational analysis pages. Application Processing remains available separately for day-to-day work rather than duplicating analytics functionality.

## Deployment

1. Back up the existing project and database.
2. Extract the updated project ZIP over a safe copy of the current project, preserving local configuration and data.
3. No new database migration is required for these UI/API changes.
4. Restart the Node.js application and sign in as the Managing Director.
5. Verify Organisation Chart, Employee Directory filters and detail tabs, Application Analytics reference links, Request Analytics filters/back navigation, leave approvals, Holiday Calendar read-only access, payroll search and Change Password.

## Validation performed

- `node --check node-api.js` passed.
- `node --check portal/portal.js` passed.
- Full `npm test` suite passed after the changes.
- `.env` matches the baseline archive byte-for-byte.
- All 7 baseline `private-storage` files are present and unchanged.
- Final ZIP archive integrity check passed.

The SQL changes have not been applied to any live database, and browser rendering has not been visually verified in a running deployment.
