# Post-deployment checklist

## Before publish

- [ ] Confirm GoDaddy product: new Node.js Hosting or legacy cPanel Node.js App Manager.
- [ ] Confirm MySQL engine/version with `SELECT VERSION(), @@version_comment;`.
- [ ] Back up the current application, database and private document directory.
- [ ] Create a new empty dedicated database for the clean import.
- [ ] Import only `godaddy_complete.sql`.
- [ ] Confirm 59 application tables and 95 foreign-key constraints.
- [ ] Review all SQL validation query output; no FK import errors.
- [ ] Verify employee/admin and other supplied data records match the source export.
- [ ] Confirm default leave policies and lead SLA policies exist.
- [ ] Confirm no root DEFINER, triggers, routines, events or global privileges were imported.
- [ ] Set database and application secrets in GoDaddy; do not upload `.env`.
- [ ] Rotate exposed DB/SMTP credentials and review cryptographic-key rotation.
- [ ] Configure persistent private storage; restore original files using exact stored names.
- [ ] Set `SOBHAKRITA_UPLOAD_DIR` to the private persistent path.
- [ ] Set `ENABLE_BACKGROUND_JOBS=false` on preview.
- [ ] Verify `package.json` at ZIP root, `build` and `start` scripts, Node 22, no `node_modules` or `.env`.

## Public website

- [ ] `/` loads over HTTPS.
- [ ] Main navigation and all public HTML pages load.
- [ ] CSS, JavaScript, logos, fonts and images load without 404s.
- [ ] Special-day/banner endpoint and assets behave as expected.
- [ ] Contact, callback, booking, loan enquiry and insurance enquiry forms validate and submit.
- [ ] Careers page and candidate application form load.
- [ ] Public static server blocks `/.env`, `/database/`, `/private-storage/`, `/node-api.js`, `/server.js`, `/package.json` and `/data/`.

## API and database

- [ ] `/api/health/database` reports `ok: true` and `database: true`.
- [ ] Application uses the intended `DB_HOST`, `DB_PORT`, `DB_NAME` and restricted DB user.
- [ ] MySQL pool connection counts remain within the GoDaddy limit.
- [ ] Logs show no repeated connection errors, query errors or credential leakage.
- [ ] All 59 expected tables and 95 foreign keys are present.
- [ ] `auth_sessions` accepts new sessions and expires old sessions correctly.
- [ ] JSON application payload/report queries work on the target engine.

## Authentication and authorization

- [ ] Customer registration/login/logout works.
- [ ] Employee/admin login/logout works.
- [ ] Google sign-in works if configured.
- [ ] Password recovery OTP start/verify/reset works if email is configured.
- [ ] Password change and forced first-login password change work.
- [ ] Customer cannot read another customer's applications/documents.
- [ ] Employee cannot read another employee's assigned applications or admin-only endpoints.
- [ ] Branch/regional manager scope restrictions work.
- [ ] Session cookie is HttpOnly, SameSite=Lax and Secure over HTTPS.

## Application and lead workflows

- [ ] Customer can submit a loan/insurance application.
- [ ] Employee-originated application records retain branch/region snapshot values.
- [ ] Automatic lead assignment works.
- [ ] Admin/manager assignment and reassignment work.
- [ ] Assignment history and application history are written.
- [ ] Status changes update SLA stage fields correctly.
- [ ] Lender assignment works.
- [ ] Duplicate lead checks work.
- [ ] Lead follow-up creation/completion and reminders work.
- [ ] Lead SLA escalation/overdue alerts work.
- [ ] Management follow-up workflows work.
- [ ] Reports, exports and performance targets work.

## Employee and HR workflows

- [ ] Employee creation, status, organization and role changes work.
- [ ] Branch and region creation/update/activation work.
- [ ] Onboarding approval and promotion review work.
- [ ] Compensation history, payouts and payslip download work.
- [ ] Leave request, review, leave policy and holiday calendar work.
- [ ] Exit request, cancellation, review and offboarding reassignment work.
- [ ] HR document requests and document sharing work.
- [ ] HR letter generation and PDF downloads work.

## Recruitment / ATS

- [ ] Job posting creation, approval and publishing work.
- [ ] Candidate application and resume upload work.
- [ ] Candidate stage history is written.
- [ ] Interview scheduling, panel assignment and feedback work.
- [ ] Pre-offer requirements and document upload/review work.
- [ ] Offer approval submit/review work.
- [ ] Candidate appointment letter generation, email and download work.

## Documents and private storage

- [ ] `SOBHAKRITA_UPLOAD_DIR` points to persistent private storage, not `public/assets`.
- [ ] Directory permissions restrict access to the application process.
- [ ] Existing avatars, resumes, HR documents, candidate documents and pre-offer files have been restored.
- [ ] Upload MIME/type/size validation rejects unsupported files.
- [ ] Random stored filenames avoid duplicate-name overwrites.
- [ ] Authenticated download routes enforce ownership/role access.
- [ ] Files cannot be fetched directly through static URLs.
- [ ] File backup and restore procedure is documented.

## Email and notifications

- [ ] SMTP host/port/TLS/user/from/password settings are valid.
- [ ] Test email arrives at an internal mailbox.
- [ ] Customer confirmation and staff notifications work.
- [ ] Notification outbox marks success and records delivery events.
- [ ] SMTP failure increments attempts and retries without duplicate sends beyond the configured workflow behavior.
- [ ] `ENABLE_BACKGROUND_JOBS=true` is set only on the single production worker.
- [ ] Preview has `ENABLE_BACKGROUND_JOBS=false`.
- [ ] Daily/weekly/monthly report schedule behavior and retry handling are verified.

## Final monitoring

- [ ] No secrets, password hashes, PII or document contents appear in logs.
- [ ] CPU/memory and database connections remain within account limits.
- [ ] Restart/redeploy does not lose required data or document files.
- [ ] Scheduled tasks resume safely after a process restart.
- [ ] Database and private file backups are enabled and restore-tested.
- [ ] Record deployment version, import date, MySQL version, Node version and outstanding risks.

**Do not mark deployment complete until private file persistence and the MySQL runtime import have been verified on the actual GoDaddy product.**
