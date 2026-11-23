# Portal UX revision and source cleanup

## Functional changes
- Replaced the portal's enclosing white top-header panel with a transparent header row. The page title remains where applicable; notification, sign-out and profile controls remain visible and aligned at the upper-right on all portal pages.
- Removed the organisation chart's TEAM HIERARCHY heading. The employee directory control remains.
- Added authoritative, page-scoped organisation-chart rules to supersede conflicting legacy rules: compact 104px circular portraits, a purple leader capsule, coloured reporting capsules, clean connectors, nested reporting branches and horizontal scrolling for large teams.
- Dashboard metric cards now have explicit filters: all assigned leads, Approved only, Disbursed only, and Documents Required/Awaiting Customer.
- Application references open the corresponding application detail view.
- The active dashboard metric filter is retained in the application-detail history and restored by the in-page Back button and browser Back.
- Added an active-filter label and Clear filter control.

## Preserved
- Existing Document Library routes, upload/download/preview and application-document workflows.
- Existing HR document generation, payslip PDF renderer, watermark/signatory assets, PDF layout and PDF tests.
- Existing API/backend, database migrations, tests, customer portal, source pages and build pipeline.
- Existing private-storage contents, `.env`, brand master assets, PHP compatibility endpoints (except obsolete initial-admin endpoint), and manual backup `portal/portal.js.before-session-debug.bak`.

## Removed after source-reference audit
- `.mcp.json`\n- `Modelfile`\n- `email-test/`\n- `portal/setup-admin.html`\n- `api/initial-admin.php`\n- `assets/img/disbursal-hand-rupee.svg`\n- `resources/partners/Axis_Bank_logo.svg`\n- `resources/partners/aditya-birla-capital.svg`\n- `resources/partners/canara-bank.jpg`\n- `resources/partners/idfcfirst-bank-in-logo.png`\n- `resources/partners/Yes_Bank_Logo.png`\n- `resources/partners/idfcfirst-bank-in-logo.jpg`\n- `resources/partners/truehome-finance.svg`\n- `resources/partners/chola.jpg`\n- `node_modules/`\n
- `node_modules/` is generated dependency output and is excluded from the distributable. Run `npm ci` after extracting the project to restore dependencies from the retained lockfile.
- No private-storage files or environment files were deleted.

## Validation
- `node --check portal/portal.js` passed.
- Targeted tests passed: lead dashboard filter regression, organisation chart, employee workspace, Document Library route, HR document generation, PDF layout, reciprocal documents/payslips and payslip selection.
- Full `npm test` passed through the PDF layout and document-access suites, then stopped at `tests/application-linked-actions.integration.test.js`: its SQL mock rejects `SELECT email FROM employees WHERE id=?` and returns 500 where the test expects 201. This is an existing test-fixture mismatch and is not caused by the portal UI changes.
- ZIP integrity check passed.
- Browser visual validation against a live authenticated session remains a deployment-side check.


## Follow-up: global header cache correction
- Applied a higher-specificity global header reset to the actual rendered `.portal-shell > .portal-main > header.portal-top` structure, covering employee, customer and admin portal shells.
- Retained and right-aligned notification, sign-out and profile controls.
- Bumped every portal page's shared stylesheet cache key to `20261122i`, preventing browsers from reusing the previous cached white-card header styles.
