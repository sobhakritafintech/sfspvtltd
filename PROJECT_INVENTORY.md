# Project inventory and inspection checklist

## Source package inventory

- Original ZIP: `sfspvtltd_orig.zip` (approximately 22 MB).
- Extracted source files: 198 before generated deliverables were added; `.git` was excluded from extraction and `node_modules` was not present as a project dependency folder.
- Current prepared project file count: 201 (includes the consolidated SQL and generated audit documents).
- File-type counts in prepared project: .css: 4, .example: 1, .html: 58, .jpg: 8, .js: 14, .json: 4, .md: 11, .png: 22, .ps1: 2, .py: 3, .sql: 1, .svg: 25, .txt: 2, .webmanifest: 1, .webp: 1, .xml: 1, [no extension]: 43.
- Main app root contains `server.js`, `package.json`, `package-lock.json`, `node-api.js`, and static website files.

## Architecture inventory

| Area | Files / locations | Purpose |
|---|---|---|
| HTTP entry point | `server.js` | Native Node.js HTTP server, public static pages, forms, chat routes, compression/cache, dispatch to portal API. |
| Portal API | `node-api.js` | Authentication, sessions, role checks, customer/employee/admin APIs, application, query, document, HR, recruitment, leave, payout, organization and lead operations. |
| First administrator | `node-admin.js` | Trusted-terminal-only first admin bootstrap; no public bootstrap route. |
| Shared configuration | `config.js`, `.env.example` | Email branding, security policy, SMTP and integration configuration. |
| Logging | `logger.js` | Structured log output and request correlation. |
| Customer assistant | `sobhi-customer.js`, `data/chat-faqs.txt` | FAQ retrieval, application status and EMI/support conversation handling. |
| Notifications | `services/notification-service.js` | Email delivery, transactional notification outbox and retry handling. |
| Portal UI | `portal/*.html`, `portal/portal.js`, `portal/portal.css` | Customer, employee and admin portal interface. |
| Public UI | root `*.html`, `assets/`, `src/pages/`, `src/partials/` | Public marketing pages, styles, branding and source-page variants. |
| Dynamic banners | `public/banner.html`, `public/js/`, `public/config/`, `public/banners/` | Special-day/banner rendering and configuration. |
| Database | `godaddy_complete.sql` | Single consolidated database import artifact. |
| Private file storage | `private-storage/` | Empty folder placeholders only in supplied ZIP; actual document binaries were not included. |

## Main application features found in the API

The backend exposes 128 portal action identifiers and 17 authentication/chat action identifiers. Feature groups found in the source include:

- Customer and employee registration, password login, Google sign-in, session/logout, password recovery, profile and account-reference details.
- Application submission, status changes, assignments, reassignment, assignment history, customer/employee access scopes, duplicate checks, reporting and exports.
- Lenders and products, lead allocation rules, SLA policies, lead follow-ups, management follow-ups, alerts, performance targets and scheduled management reports.
- Customer support queries, query messages, chat sessions/messages and notifications.
- Document requests, customer uploads/downloads, HR document library, candidate resumes, pre-offer documents and candidate appointment/HR letters.
- Employee organization directory, branch/region administration, onboarding approval, promotion, compensation, payouts, leave requests/policies, holidays, exit/offboarding and payslips.
- Recruitment job postings, candidate applications, interview rounds/panels, stage history, pre-offer requirements/documents, offer approvals and candidate documents.
- Website forms, email templates, customer confirmations, AI chat, speech transcription/synthesis and dynamic banners.

## File inspection checklist

### Backend and configuration

- [x] `package.json`, `package-lock.json`
- [x] `server.js`
- [x] `node-api.js`
- [x] `node-admin.js`
- [x] `config.js`
- [x] `logger.js`
- [x] `sobhi-customer.js`
- [x] `services/notification-service.js`
- [x] `.env.example`, `.gitignore`, `.htaccess`, `private-storage/.htaccess`

### Frontend and static assets

- [x] All 58 HTML files inventoried; all inline JavaScript blocks were extracted and syntax-checked.
- [x] All 14 JavaScript files passed `node --check`.
- [x] All 4 CSS files inventoried.
- [x] Portal UI (`portal/portal.js`, three portal pages, CSS) inspected for API action coverage.
- [x] JSON configuration and manifest files inventoried.
- [x] Public pages, source page variants, image/font/logo assets and banner assets inventoried; binary assets are not interpreted as code.

### Database and documentation

- [x] Both original SQL files inspected: `database/SFS-COMPLETE-FRESH-INSTALL.sql` and `database/INSERT-MANAGING-DIRECTOR.sql`.
- [x] Supplied database export inspected: 59 table definitions, 95 foreign-key constraints, two triggers, 26 INSERT statements / 206 existing rows.
- [x] Existing README, GoDaddy deployment, first-admin, local setup, rollback and release-cleanup documents inspected.
- [x] Generated SQL statically checked for object counts, references, duplicate constraint names, omitted triggers/routines and dangerous DROP/DEFINER/GLOBAL statements.

### Not inspected / not supplied

- [ ] GoDaddy account settings, actual hosting plan/product, MySQL server version and database-user grants (not accessible from uploaded files).
- [ ] Live database connectivity/import test (no MySQL server/client was available in the work environment).
- [ ] Actual private document binaries / original storage directory (the ZIP contains only `.gitkeep` placeholders).
- [ ] Live SMTP, Google OAuth, Gemini, webhook, file upload and browser workflow tests (credentials and external runtime are not available).
- [ ] A separate automated application test suite (no test suite was present in the supplied ZIP).

## Inspection status

The source package has been inventoried and static-checked. This is not a claim of successful production deployment or full live functional QA. The unresolved hosting, database-version and private-storage facts are listed above and in the deployment guide.

## Detailed inspected source file list

### JavaScript (14 files)
- `assets/js/auth.js`
- `assets/js/journey-slider.js`
- `assets/js/main.js`
- `assets/js/sobhi-boot.js`
- `assets/js/sobhi-chat.js`
- `config.js`
- `logger.js`
- `node-admin.js`
- `node-api.js`
- `portal/portal.js`
- `public/js/special-days-engine.js`
- `server.js`
- `services/notification-service.js`
- `sobhi-customer.js`

### HTML (58 files)
- `404.html`
- `about.html`
- `agriculture-loan.html`
- `apply.html`
- `book-a-call.html`
- `business-loan.html`
- `car-loan.html`
- `careers.html`
- `contact.html`
- `disclaimer.html`
- `education-loan.html`
- `emi-calculator.html`
- `enquiry.html`
- `fees.html`
- `home-loan.html`
- `index.html`
- `industrial-loan.html`
- `insurance-application.html`
- `insurance-enquiry.html`
- `insurance-services.html`
- `loans.html`
- `login.html`
- `mortgage-loan.html`
- `personal-loan.html`
- `portal/admin.html`
- `portal/customer.html`
- `portal/employee.html`
- `portal/login.html`
- `portal/setup-admin.html`
- `privacy-policy.html`
- `public/banner.html`
- `src/pages/404.html`
- `src/pages/about.html`
- `src/pages/apply.html`
- `src/pages/book-a-call.html`
- `src/pages/business-loan.html`
- `src/pages/car-loan.html`
- `src/pages/careers.html`
- `src/pages/contact.html`
- `src/pages/disclaimer.html`
- `src/pages/education-loan.html`
- `src/pages/emi-calculator.html`
- `src/pages/fees.html`
- `src/pages/home-loan.html`
- `src/pages/index.html`
- `src/pages/industrial-loan.html`
- `src/pages/insurance-services.html`
- `src/pages/loans.html`
- `src/pages/mortgage-loan.html`
- `src/pages/personal-loan.html`
- `src/pages/privacy-policy.html`
- `src/pages/terms-conditions.html`
- `src/pages/thank-you.html`
- `src/partials/footer.html`
- `src/partials/head.html`
- `src/partials/header.html`
- `terms-conditions.html`
- `thank-you.html`

### CSS (4 files)
- `assets/css/brand-theme.css`
- `assets/css/style.css`
- `portal/portal.css`
- `public/css/special-days.css`

### JSON configuration/manifests (4 files)
- `package-lock.json`
- `package.json`
- `public/banners/manifest.json`
- `public/config/special-days.config.json`

### Markdown documentation (11 files)
- `CODE_CHANGES.md`
- `COMPATIBILITY_REPORT.md`
- `DATABASE_AUDIT.md`
- `FIRST-ADMIN-SETUP.md`
- `GODADDY_DEPLOYMENT_GUIDE.md`
- `LOCAL-SETUP-WINDOWS.md`
- `POST_DEPLOYMENT_CHECKLIST.md`
- `PROJECT_INVENTORY.md`
- `README.md`
- `RELEASE-CLEANUP-REPORT.md`
- `ROLLBACK-AND-RECOVERY.md`

### SQL source inspection
- `database/SFS-COMPLETE-FRESH-INSTALL.sql` (original source; consolidated output is `godaddy_complete.sql`).
- `database/INSERT-MANAGING-DIRECTOR.sql` (original optional seed; not included in final package because first-admin setup is handled by `node-admin.js`).
- `sobhakrita_godaddy_export_new.sql` (separate uploaded database export; not included as a second SQL file in the final package).
