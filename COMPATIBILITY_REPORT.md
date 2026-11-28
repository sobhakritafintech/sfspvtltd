# GoDaddy compatibility report

## Executive result

The supplied application is a CommonJS Node.js application using the native Node HTTP server, `mysql2/promise`, and Nodemailer. It does not require PHP, Apache, native Node addons, Docker, or a separate frontend build system. The source is close to a managed Node.js deployment, but the original package missed GoDaddy's required `build` script and contained a TCP port binding bug when `PORT` was supplied as a string. These were corrected.

**Deployment status: prepared for review, not yet production-validated.** The target GoDaddy product, MySQL version, private persistent document storage and real SMTP connectivity still need confirmation. No live MySQL server or GoDaddy account was available in this environment.

## GoDaddy platform requirements

The current GoDaddy Node.js Hosting documentation requires `package.json` at the ZIP root, non-empty package metadata, `build` and `start` scripts, runtime packages in `dependencies`, no uploaded `node_modules`, and listening on `process.env.PORT`. GoDaddy's current Node.js Hosting product runs Node.js 22; the `engines` field does not override the platform runtime. The application now declares `engines.node = 22.x`, has a static syntax-check `build` script, `npm start`, and parses the port as a TCP number. See:

- https://developer.godaddy.com/en/docs/api-users/hosting/app-requirements
- https://developer.godaddy.com/en/docs/api-users/hosting/workflows/deploy-nodejs-app
- Preview/publish variants and shared database warning: https://www.godaddy.com/resources/news/deploy-a-node-js-app-to-godaddy-from-your-terminal-or-let-your-coding-agent-do-it
- Persistent file guidance: https://www.godaddy.com/en-in/help/deploy-my-cursor-or-claude-app-with-nodejs-hosting-42908
- https://www.godaddy.com/en-in/help/what-is-nodejs-hosting-42915

GoDaddy's newer Node.js Hosting product is distinct from legacy cPanel Web Hosting's Node.js Application Manager. The deployment steps and filesystem behavior are not interchangeable. Confirm which product is attached to the account before uploading.

## Confirmed compatibility issues and fixes

| Area | Finding | Classification | Change / disposition |
|---|---|---|---|
| `package.json` | No `build` script; GoDaddy Node.js Hosting runs `npm run build`. | Confirmed platform mismatch | Added `build` invoking the core JavaScript syntax check, plus `check`; retained `start: node server.js`. |
| `server.js` port | `process.env.PORT` is a string. Passing a string to `net.Server.listen()` can be interpreted as a socket path rather than a TCP port. | Confirmed Node.js bug | Parse and validate `PORT` as an integer before `server.listen()`. |
| Node runtime | Uses CommonJS, `node:` built-ins, global `fetch`, `AbortSignal.timeout`, `crypto.scrypt`, and other APIs compatible with Node 22. | Compatible with Node 22 by static review | Set `engines.node` to `22.x`. No runtime test on GoDaddy was possible. |
| Dependencies | Runtime dependencies are `mysql2` and `nodemailer`; both are pure JavaScript at application level and are in `dependencies`. | No native addon identified | Kept dependencies and lockfile; `node_modules` excluded from package. `npm ci` could not finish within the execution timeout, so dependency installation remains unverified. |
| MySQL pools | Separate pools existed in `server.js` and `node-api.js`, with fixed connection counts. | Shared-host resource concern | Added bounded environment-controlled pool sizes (`DB_WEB_POOL_SIZE`, `DB_POOL_SIZE`) and connection timeout/keepalive settings. Defaults: 2 website-form connections + 5 portal API connections. Confirm the account's connection limit. |
| MySQL features | Application uses JSON columns/functions, InnoDB transactions, foreign keys, enums, two CHECK constraints, and `SELECT ... FOR UPDATE SKIP LOCKED` in notification processing. | MySQL-version dependency | Target MySQL 8.0.16+ so CHECK constraints are enforced (or a verified compatible engine/version). Run `SELECT VERSION(), @@version_comment;` on GoDaddy before import. |
| Triggers | Supplied dump contains two `BEFORE INSERT/UPDATE` triggers on `applications`, both defined as `root@localhost`. | Confirmed import risk | Omitted from consolidated SQL; Node API already writes the snapshot columns in application creation, assignment, reassignment and offboarding paths. Details are in `DATABASE_AUDIT.md`. |
| Stored routines | Export has no stored procedures/functions/events/views. The separate fresh-install SQL has a temporary column-migration procedure and prepared DDL. | Confirmed source-script dependency only | The consolidated file contains the final table definitions, so the temporary routine and dynamic DDL are not needed. No runtime `CALL` dependency was found. |
| Privileges | No `SET GLOBAL`, `CREATE USER`, `GRANT`, or `SUPER` operation is needed by the generated SQL. | Compatible by design | Database and user creation remain a GoDaddy control-panel task. The SQL contains no privileged account setup. |
| Environment secrets | The original `.env.example` included credential-like values; the ZIP also contained `.env`. | Confirmed security exposure | Replaced `.env.example` with placeholders and exclude all `.env*` files other than `.env.example` from the final ZIP. Rotate credentials from the uploaded files. |
| SMTP | SMTP host/user were hardcoded in `config.js`; password was already environment-based. | Confirmed configuration weakness | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_FROM`, and `SMTP_PASSWORD` are now environment-driven. Verify GoDaddy mailbox settings and outbound SMTP access. |
| Private files | Application stores avatars, resumes, HR documents, candidate documents and pre-offer documents on local disk. ZIP contains only `.gitkeep` placeholders, not actual document binaries. | Confirmed data migration gap; persistence is product-dependent | Production now requires `SOBHAKRITA_UPLOAD_DIR` and refuses to silently fall back to the app directory. Configure a persistent PRIVATE path or external private object storage. Never use `public/assets` for personal documents. |
| Background work | Timers run offboarding, outbox email, lead operations and scheduled reports inside the web process. | Confirmed lifecycle/duplication risk | Added `ENABLE_BACKGROUND_JOBS`; it defaults off. Set false on preview and true on the single production worker. GoDaddy's Oct 2026 deployment guidance says preview and publish share the database, so duplicate workers must be avoided. |
| Local JSON fallback | `server.js` writes chat-lead fallback data under `data/`. | Potential persistence restriction | Treat it as diagnostic/fallback data only; MySQL is the durable application store. Do not rely on local app filesystem for records. |
| WebSockets | No WebSocket server implementation found. | No issue identified | No WebSocket-specific hosting requirement found. |
| Cron / scheduled jobs | The application currently uses Node timers, not MySQL events or OS cron. | Hosting behavior must be confirmed | Timers work only while the process is running. For guaranteed schedules if the host can suspend/recycle the app, use a supported external scheduler/cron or a separate worker. Do not assume cron availability on the new Node.js Hosting product. |
| Static serving | `server.js` blocks `.env`, dotfiles, `private-storage`, `database`, `data`, source modules and SQL paths from static delivery. | Compatible by application code | Keep this server-side block; do not rely on `.htaccess` on the new Node.js Hosting product. |

## Database compatibility details

- All 59 exported tables use InnoDB and `utf8mb4_unicode_ci`.
- JSON columns are present; the application also uses `JSON_EXTRACT`, `JSON_UNQUOTE`, and `ANY_VALUE` in report queries.
- The application uses `FOR UPDATE SKIP LOCKED`, so MySQL 8.0 is the recommended target.
- Two CHECK constraints are present and retained: employee-code sequence bounds and nonnegative performance targets. No generated columns are present. MySQL 8.0.16+ is recommended because earlier MySQL 8.0 releases did not enforce CHECK constraints.
- The supplied dump's trigger wrapper includes `utf8mb4_0900_ai_ci` and `DEFINER=root@localhost`; both trigger definitions are removed from the new script.
- The generated SQL adds the 95 foreign keys after the data load with FK checks enabled, so MySQL validates the imported references when constraints are added.
- `godaddy_complete.sql` is for a new empty database. It is not an in-place upgrade. Do not import it over existing live tables.

## Node.js application behavior and workflows

The backend has 128 portal action identifiers and 17 authentication/chat action identifiers. Major workflows include customer/employee/admin login and recovery, role-scoped portal APIs, application creation and assignment, lender and lead management, leave and HR, onboarding and offboarding, recruitment/ATS, documents, notifications, reporting, customer support, public website forms, AI chat, and banners. The source code uses parameterized `execute()` calls for dynamic values and explicit transactions for several multi-table workflows. Runtime behavior still needs integration tests against the target schema.

## Secrets and key-rotation warning

Treat credential-like values in the uploaded `.env` and `.env.example` as exposed. Rotate the database and SMTP credentials before production use. The source `.env.example` also exposed key-like values:

- `APPLICATION_PII_ENCRYPTION_KEY`: do not replace blindly if encrypted KYC/account-reference values already exist; changing it makes old ciphertext unreadable unless values are re-encrypted with a controlled key-rotation process.
- `CAREER_IDENTITY_HMAC_KEY`: changing it changes candidate identity hashes and can break duplicate matching; preserve or plan a versioned migration.
- `OTP_HMAC_SECRET`: rotation invalidates pending OTP challenges; coordinate rotation with active password-recovery sessions.

The final package contains no real `.env` file or secret values. See the deployment guide for secure environment setup.

## Validation performed

- [x] Extracted source archive excluding `.git`.
- [x] All 14 JavaScript files passed `node --check` after changes.
- [x] All inline JavaScript blocks found in 58 HTML files passed syntax checking (3 blocks found).
- [x] Generated SQL statically checked for 59 tables, 95 FK constraints, 26 INSERT statements / 206 source rows, duplicate constraint names, and no trigger/routine/DEFINER/DROP/GLOBAL commands.
- [x] Quote-aware source-data check found no orphaned values among the 95 declared foreign keys.
- [ ] `npm ci` / `npm run build` execution: `npm ci` did not complete within the execution timeout; rerun on a network-enabled machine or GoDaddy build environment.
- [ ] MySQL import and FK enforcement: no local MySQL client/server was available.
- [ ] GoDaddy preview/publish, SMTP, upload/download and full application workflows: not performed.

## Remaining blockers before production

1. Confirm GoDaddy product: new Node.js Hosting or legacy cPanel Node.js App Manager.
2. Confirm target MySQL version and `@@version_comment`.
3. Configure a persistent private document store and migrate the actual files; the ZIP contains no document binaries.
4. Rotate exposed DB/SMTP credentials and review cryptographic key rotation carefully.
5. Run SQL import and the full post-deployment checklist in a staging database/environment.
