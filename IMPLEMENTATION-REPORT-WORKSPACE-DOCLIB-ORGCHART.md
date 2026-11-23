# Sobhakrita — Workspace, Document Library routing and Organisation Chart review

## Scope
Reviewed the latest cleaned project archive and applied only the requested employee Workspace, Document Library routing/diagnostics, and reference organisation-chart changes. No database records or schema definitions were changed.

## Findings

### Document Library 404
- The frontend page already exists: `renderEmployeeDocuments()` in `portal/portal.js` calls `GET /api/employee-hr-documents`.
- The handler already exists in `node-api.js` as `employeeHrDocuments()` and is registered in the node API dispatcher.
- The required table migration already exists at `database/migration-employee-compensation-and-hr-documents.sql`.
- The main `server.js` had the endpoint inside a generic allow-list. The reported request log contained `http.request.started` and a 404, but no `node_api.handler.started`. That means the request was not reaching the Node API handler in the running deployment. It is consistent with an older/mismatched deployed `server.js` or an upstream route dispatch, not a missing page implementation.
- Made the endpoint an explicit early dispatch in `server.js` and added a `server.route.dispatch` debug event. Added a regression test verifying the UI path, main-server dispatch, node-api handler registration and migration all exist.
- The UI's load-error state now displays HTTP status and request ID when available, so a future routing issue can be diagnosed from the page rather than a generic connection message.
- If the table is absent in the live database, apply the existing migration once. A missing table would normally produce a database error (typically 500), not the route-level 404 shown in the supplied log.

Expected log sequence after deploying/restarting this build:
1. `http.request.started` for `/api/employee-hr-documents`
2. `server.route.dispatch` with target `node-api.employee-hr-documents`
3. `node_api.handler.started` for the same route
4. `node_api.handler.completed` and HTTP 200 (or a meaningful authenticated/database error)

If step 2 is absent after deployment, the request is still reaching an older Node process or a reverse proxy/static host rather than this `server.js`.

### Employee Workspace and role model
- The employee shell grouped navigation omitted a `Workspace` section even though the underlying pages and routes existed.
- Added `Workspace` with Leads, Search Leads, Enquiries and Pending Actions.
- Kept existing backend scopes intact: employees see applications assigned to their own employee ID and enquiries assigned to their own employee ID. No broadening of access was introduced.
- In the supplied application model, employee accounts are in `employees` and `role` is `ENUM('employee','admin')`. There are no separate Sales, Lead, or Enquiry roles/permission groups in the current implementation.
- The employee Workspace menu is shown when the authenticated account role is `employee`. Admins have separate Business Operations navigation. Leads/enquiries can still appear empty when records are not assigned to that employee.
- Added safe SELECT-only inspection queries in `database/employee-workspace-role-and-assignment-checks.sql`.

### Organisation chart
- Replaced the long sequence of contradictory organisation-chart CSS overrides with one authoritative block.
- Retained the supplied reference composition and exact base dimensions: leader 390×148px with 146px portrait; direct-report card 302×229px with 148px portrait and 109px colour capsule; connector lines and colour order (purple, lime, aqua, teal, then orange).
- Kept employee photo loading and initials fallback (including failed image fallback), recursive reporting relationships, branch toggles and employee directory.
- A dummy-data HTML preview was assembled for review. Headless Chromium was unavailable in this execution environment; WeasyPrint does not support several CSS layout features used here (`max-content`, `place-items`, etc.), so its rendered preview is not treated as valid browser evidence. No claim of browser visual QA is made.

## Files changed
- `server.js`
- `portal/portal.js`
- `portal/portal.css`
- `package.json` (added the new route regression test to `npm test`)
- `tests/employee-workspace-ux.test.js`
- `tests/employee-organization-chart.test.js`
- `tests/employee-document-library-route.test.js` (new)
- `database/employee-workspace-role-and-assignment-checks.sql` (new, SELECT-only)

## Validation
Passed:
- `node --check portal/portal.js`
- `node --check server.js`
- `node --check node-api.js`
- `node --check tests/employee-document-library-route.test.js`
- `node tests/employee-workspace-ux.test.js`
- `node tests/employee-organization-chart.test.js`
- `node tests/employee-compensation-documents.test.js`
- `node tests/employee-document-library-route.test.js`
- ZIP integrity check (performed after packaging)

Full `npm test` execution reached the database-dependent `application-document-staff-access.test.js` after the earlier tests passed, then stopped because `mysql2/promise` was not installed in this extracted cleaned project (`node_modules` is intentionally excluded from the ZIP). It was not a test assertion failure. Browser/live database verification was not available.

## Deployment notes
1. Back up the live project first.
2. Deploy the full updated project or at minimum the changed files together (`server.js`, `portal/portal.js`, `portal/portal.css`, `package.json`, and the new test/SQL files).
3. Preserve `.env`, `private-storage`, and `api/private-config.php` from the live installation.
4. Run `npm ci` in the deployed project and restart the Node process (`npm start` or the hosting process manager).
5. Open Document Library and check for the expected route-dispatch log sequence above.
6. Run the SELECT-only SQL file to confirm the signed-in account role and whether Leads/Enquiries are assigned to that employee.
7. If `employee_hr_documents` does not exist, apply `database/migration-employee-compensation-and-hr-documents.sql` once. Do not run the fresh-install schema against live data.
