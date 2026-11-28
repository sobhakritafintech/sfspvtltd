# Code changes

## Summary

The changes are deliberately limited to deployment compatibility, safe configuration, database-trigger replacement assurance, background-worker control, and private-file safety. Public page content and portal UI behavior were not rewritten.

## File-by-file changes

### `package.json`
- Added `engines.node: 22.x` for the current GoDaddy Node.js Hosting runtime.
- Added a `build` script that runs the core JavaScript syntax checks; GoDaddy's Node.js Hosting build process requires a build script even when there is no bundling step.
- Added `check` for core server/API/config/service files.
- Preserved `start: node server.js` and `setup:first-admin: node node-admin.js`.
- Kept `mysql2` and `nodemailer` as runtime dependencies.

### `package-lock.json`
- Updated the root package metadata to record the Node.js engine requirement. Dependency versions and integrity records were otherwise retained.

### `server.js`
- Parses `PORT` as an integer and validates its range before calling `server.listen()`. This avoids Node's string-argument socket-path overload when the host provides `PORT` as a string.
- Adds bounded `DB_WEB_POOL_SIZE` support (default 2, max 5), a connection timeout and TCP keepalive for the website-form database pool.
- Gates offboarding, notification outbox, lead operations and scheduled report timers behind `ENABLE_BACKGROUND_JOBS=true`. Default is disabled to avoid duplicate workers in GoDaddy preview; enable only in the single production worker variant.

### `node-api.js`
- Adds bounded `DB_POOL_SIZE` support (default 5, max 10) for the portal API pool.
- Adds `privateStorageRoot()`. In production, private document features now require an explicit `SOBHAKRITA_UPLOAD_DIR`; the app no longer silently writes personal documents to an application directory that may be replaced during deployment.
- Routes avatar, resume, HR, candidate and pre-offer document paths through the configured private root while preserving the existing subdirectory names and stored filenames.
- Documents that application attribution snapshots are maintained by Node.js rather than the removed root-defined database triggers. Existing insert, automatic assignment, manager assignment/reassignment and offboarding paths already explicitly write the snapshot fields.

### `config.js`
- Makes SMTP host, port, TLS mode, username and sender address configurable with `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, and `SMTP_FROM`.
- Keeps the existing GoDaddy SMTP host/account as non-secret defaults; passwords remain environment-only.

### `.env.example`
- Replaced credential-like values from the uploaded example with placeholders.
- Added DB pool settings, SMTP settings, cryptographic key placeholders, `ENABLE_BACKGROUND_JOBS`, and the persistent private upload path.
- Does not contain production credentials.

### `godaddy_complete.sql`
- Created the only SQL file in the prepared application package.
- Contains all 59 exported tables, 26 INSERT statements / 206 existing export rows, all 95 foreign keys, and the install-script defaults for leave policies, the 2026 holiday calendar and lead SLA policies.
- Removes the two `root@localhost` triggers; their application attribution behavior is already implemented in Node.js write paths.
- Does not contain destructive DROP statements, stored routines, triggers, events, functions, views, DEFINER clauses, user/grant statements or privileged global settings.
- Creates tables, imports data, inserts safe default reference rows, enables FK checks, adds constraints and ends with read-only validation queries.
- Is for a new empty database only, not an in-place migration.

### Documentation
- Added `PROJECT_INVENTORY.md`, `COMPATIBILITY_REPORT.md`, `DATABASE_AUDIT.md`, `CODE_CHANGES.md`, `GODADDY_DEPLOYMENT_GUIDE.md`, and `POST_DEPLOYMENT_CHECKLIST.md`.
- Updated README/local setup/rollback/release documentation to refer to the single consolidated SQL file and current deployment behavior.

## Business logic preservation

No application feature was intentionally removed. The two database triggers only filled missing organization attribution snapshot columns. The current Node.js API already supplies these columns on all identified application write paths. The temporary procedure in the original install SQL only performed conditional schema DDL and is not runtime business logic; the final exported schema already includes its columns.

## Files not modified

No public HTML page, portal HTML, portal JavaScript, public JavaScript, CSS, image, logo, banner, or customer FAQ content was changed. Existing request/response shapes and authentication/authorization code were not intentionally altered.

## Testing status

- JavaScript syntax: passed for all 14 `.js` files.
- Inline HTML JavaScript: passed for the 3 inline JS blocks found in 58 HTML files.
- `npm ci`: did not complete before the execution timeout; dependency installation must be rerun.
- MySQL import: not run; no MySQL server/client was available.
- GoDaddy deployment and end-to-end application workflows: not run.
