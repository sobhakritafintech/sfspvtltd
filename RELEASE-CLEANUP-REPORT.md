# Production release cleanup report

This package is the Node.js production runtime for GoDaddy.

## Retained
- Public HTML pages, portal UI, runtime JavaScript/CSS/images and banner assets.
- `server.js`, `node-api.js`, `node-admin.js`, `config.js`, `logger.js`, `sobhi-customer.js`, and runtime services.
- `package.json` and `package-lock.json`.
- Environment template, deployment/first-admin/rollback documentation.
- Private-storage directory structure with empty placeholders only.
- `database/SFS-COMPLETE-FRESH-INSTALL.sql` as the consolidated fresh-install schema.
- Added the three career workflow tables (`career_preoffer_requirements`, `career_preoffer_documents`, `career_offer_approvals`) because the active Node.js API references them but the supplied SQL files did not define them.

## Excluded from the production ZIP
- `.env` and all real private-storage files (uploaded candidate, employee and customer documents).
- `node_modules` (install from the lock file on GoDaddy).
- Test suite and test fixtures.
- Development tools, preview renders, patch notes, temporary reports, unused journey SVGs and an unreferenced address helper script.
- Duplicate `src/` page tree and legacy PHP API folder. The documented production architecture is Node.js-only.
- Historical SQL migrations, sample data and the retired legacy `schema.sql`; the consolidated fresh-install SQL replaces these for new installations.

## Validation performed on the source package before cleanup
- Node.js test chain passed through the organization-role/access tests, then stopped at `employee-onboarding-approval.test.js` because the test expects a temporary password to be emailed to the reporting manager. Current implementation intentionally avoids emailing passwords and instead tells the manager that HR will coordinate secure account access. This is an existing test/expectation mismatch, not a PDF regression.
- `career-offer-documents-salary-watermark.test.js`: passed after PDF update.
- `employee-pdf-layout.test.js`: passed.
- `node --check node-api.js`: passed after PDF update.
- Generated a 4-page preview PDF and visually checked pages 1 and 4. Header spacing and compensation table contrast are corrected.

Live GoDaddy/MySQL deployment and end-to-end DB checks still need to be performed in the target hosting environment.
