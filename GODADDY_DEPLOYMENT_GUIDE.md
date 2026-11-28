# GoDaddy deployment guide — Node.js + MySQL

## 0. Confirm the GoDaddy product first

GoDaddy has more than one Node.js hosting path. Confirm whether the account uses:

1. **New GoDaddy Node.js Hosting** (upload ZIP / preview / publish interface), or
2. **Legacy Web Hosting (cPanel) Node.js Application Manager**.

This prepared package targets the current GoDaddy Node.js Hosting runtime (Node.js 22). The cPanel product has different filesystem, process and runtime controls; use its UI's selected Node version and application-root settings if that is the actual product.

Official current guides:
- Node.js app requirements: https://developer.godaddy.com/en/docs/api-users/hosting/app-requirements
- Deploy a Node.js app: https://developer.godaddy.com/en/docs/api-users/hosting/workflows/deploy-nodejs-app
- GoDaddy Node.js Hosting overview: https://www.godaddy.com/en-in/help/what-is-nodejs-hosting-42915

## 1. Back up the current production system

1. Export the current GoDaddy database and store the backup securely.
2. Download the current application files.
3. Back up the current private document storage directory, preserving all filenames and subdirectories.
4. Record the current domain, database host/name/user, Node version, SMTP settings and environment variable NAMES. Do not place passwords or keys in screenshots or tickets.
5. Do not proceed against the live database until the new import has been tested in a separate database.

The uploaded ZIP contains empty private-storage folder placeholders only. It does **not** contain existing candidate resumes, employee documents, avatars or pre-offer documents. The database export contains document metadata records, so the matching binary files must be recovered from the old server/storage backup before those records can be downloaded.

## 2. Verify the target MySQL engine/version

Create a dedicated MySQL database and database user using the GoDaddy control panel. Do not attempt `CREATE USER`, `GRANT`, `SET GLOBAL`, or root operations from the SQL import.

Before importing, run:

```sql
SELECT VERSION() AS server_version,
       @@version_comment AS server_flavour,
       @@character_set_server AS server_charset,
       @@collation_server AS server_collation;
```

The recommended target is MySQL 8.0.16+ with InnoDB. The application uses JSON functions and `FOR UPDATE SKIP LOCKED`. If GoDaddy reports MariaDB or a different MySQL version, stop and confirm compatibility before importing; do not assume a product label of “MySQL” guarantees the same feature set.

## 3. Import the one consolidated SQL file

1. Create a **new, empty, dedicated** application database.
2. Open that database in GoDaddy phpMyAdmin or the database import tool.
3. Import `godaddy_complete.sql`.
4. Do not import `database/SFS-COMPLETE-FRESH-INSTALL.sql`, `database/INSERT-MANAGING-DIRECTOR.sql`, or any other SQL file. Those original source SQL files are intentionally not included in the prepared ZIP.
5. Review the final validation query output. The table count should be 59 and the FK constraint count should be 95.
6. If any `ALTER TABLE ... ADD CONSTRAINT` fails, stop. Do not disable FK validation to force the import through; inspect the reported orphan/mismatched data and reconcile it first.

**Important:** `godaddy_complete.sql` is a clean install for an empty database. It contains no DROP statements, but it is not an in-place upgrade: running it against a non-empty database will produce “table already exists” errors and must not be used as a live schema migration.

The export contained 206 existing rows in 26 tables. Customer and loan application tables had no INSERT rows in the supplied export, so no such records are invented. The SQL also seeds only the leave-policy, 2026 holiday and lead-SLA defaults found in the application's original install SQL.

## 4. Configure Node.js Hosting

For the current GoDaddy Node.js Hosting product:

1. Upload the ZIP so `package.json` is at the ZIP root (not inside an extra parent folder). GoDaddy requires non-empty package metadata, `build` and `start` scripts, runtime packages in `dependencies`, and the app must listen on `process.env.PORT`.
2. GoDaddy installs runtime dependencies and runs `npm run build`; this package's build script runs syntax checks.
3. The start script is `node server.js`.
4. GoDaddy Node.js Hosting currently runs Node.js 22. The `engines.node = 22.x` declaration documents the intended runtime; it does not override the platform runtime.
5. Use the private preview URL for testing. Attach the required hosting plan before publishing to production.
6. Configure secrets separately for preview and publish variants.

The application now parses the platform's `PORT` as a TCP number. Do not hardcode a public port.

### Required environment variables

Set these in the GoDaddy secret/environment settings. Do not upload `.env`.

```dotenv
NODE_ENV=production
DB_HOST=your-mysql-hostname
DB_PORT=3306
DB_NAME=your_database_name
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_POOL_SIZE=5
DB_WEB_POOL_SIZE=2

APPLICATION_PII_ENCRYPTION_KEY=64_character_hex_key
OTP_HMAC_SECRET=64_character_hex_secret
CAREER_IDENTITY_HMAC_KEY=64_character_hex_secret

SMTP_HOST=smtpout.secureserver.net
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=services@sobhakrita.com
SMTP_FROM=services@sobhakrita.com
SMTP_PASSWORD=your_mailbox_password

PUBLIC_BASE_URL=https://www.your-domain.example
GOOGLE_CLIENT_ID=your_google_oauth_web_client_id
GEMINI_API_KEY=your_gemini_api_key
SOBHAKRITA_UPLOAD_DIR=/absolute/path/to/persistent/private/storage
ENABLE_BACKGROUND_JOBS=true
```

Only set optional integrations if those features are intended to run. Generate independent 32-byte random hex keys with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Do not replace `APPLICATION_PII_ENCRYPTION_KEY` or `CAREER_IDENTITY_HMAC_KEY` if production data already depends on the old keys without a reviewed migration plan. A changed PII key makes old ciphertext unreadable; a changed HMAC key breaks existing candidate identity matching. The original uploaded `.env` and `.env.example` contain credential-like values; rotate the database and SMTP credentials and review key rotation before production.

### Preview versus production background jobs

GoDaddy's published deployment guidance notes that preview and production share one database. The preview and publish variants have separate source, secrets and URLs, but preview test writes can affect production data. This application therefore runs scheduled tasks only when `ENABLE_BACKGROUND_JOBS=true`.

- Preview variant: set `ENABLE_BACKGROUND_JOBS=false`.
- Single production worker: set `ENABLE_BACKGROUND_JOBS=true`.
- Do not enable the flag in both variants or in multiple simultaneously running copies against the same database.

The workers handle employee offboarding checks, notification outbox delivery, lead SLA/follow-up operations and scheduled lead reports. If the hosting product can suspend/recycle the app, in-process timers cannot guarantee exact schedule delivery; use an approved external scheduler/cron or worker arrangement for business-critical schedules.

## 5. Configure persistent private document storage — mandatory

The application stores private files in these subdirectories under `SOBHAKRITA_UPLOAD_DIR`:

- `avatars/`
- `career-resumes/`
- `career-documents/`
- `career-preoffer-documents/`
- `hr-documents/`

Production code now refuses to use the app directory as a fallback when `SOBHAKRITA_UPLOAD_DIR` is absent. Configure a persistent, writable **private** storage location and migrate the old files there, retaining exact stored filenames. Ensure directory access is restricted and the files are not web-public.

GoDaddy's Node.js Hosting help guidance recommends `public/assets` for files that must persist between deployments. That is not an acceptable location for applicant KYC, resumes, employee HR records or other private documents. Do not put these documents in `public/assets`. Confirm with GoDaddy whether the chosen product supports a persistent private mounted path outside the public web root. If it does not, select a private object-storage provider and implement its SDK integration before enabling document uploads. This package currently uses filesystem storage; object storage integration has not been implemented.

## 6. Configure SMTP and external integrations

- Verify the mailbox and SMTP host/port/TLS values with GoDaddy for the specific mailbox plan.
- Set `SMTP_PASSWORD` only in hosting secrets.
- Confirm outbound SMTP is permitted from the chosen Node.js hosting product.
- Verify SPF, DKIM and DMARC for the sending domain.
- Configure `GOOGLE_CLIENT_ID` and allowed JavaScript origins/redirect configuration in Google Identity Services.
- Configure `GEMINI_API_KEY` only if the AI customer assistant is enabled.
- `LEAD_EMAIL_WEBHOOK` is optional and is not required when SMTP is used.

## 7. Install, start and verify

For the new Node.js Hosting product, use the ZIP upload/build/preview/publish flow. For cPanel Node.js App Manager, use the app root containing `server.js`, select a compatible Node runtime, configure the environment variables, run `npm install`/`npm ci`, and set the startup file to `server.js`.

After startup:

1. Open `/` and confirm the public website renders.
2. Open `/api/health/database`; expected JSON includes `ok: true` and `database: true`.
3. Open `/login.html` and test authentication with an existing account or the approved first-admin procedure.
4. Verify role-based portal access.
5. Test application creation, assignment, status changes and reporting.
6. Test customer and employee document upload/download only after private storage is configured and restored.
7. Test SMTP delivery and notification outbox retries.
8. Verify logs do not expose credentials, password hashes, encrypted payloads or private document contents.
9. Confirm protected paths such as `/node-api.js`, `/database/`, `/private-storage/` and `/.env` are not served publicly.

## 8. First administrator

The database export contains existing employee/admin records. Do not create a second administrator automatically. If the new database has no admin account, use `node-admin.js` only from a trusted terminal with the `SOBHAKRITA_INITIAL_ADMIN_*` variables described in `FIRST-ADMIN-SETUP.md`. Never expose an administrator bootstrap route.

## 9. Troubleshooting

| Symptom | Checks |
|---|---|
| Build fails | Confirm `package.json` is at ZIP root; run `npm run check`; inspect GoDaddy build logs. |
| App fails to start | Confirm Node 22, `start: node server.js`, dependencies installed, valid secrets and startup logs. |
| App binds to wrong port | Ensure host sets `PORT`; do not override with a string path; current server parses it numerically. |
| Database not configured | Check exact `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` names and restart the app. |
| Access denied | Verify the database user/password and grants on the selected database; do not use root. |
| Unknown database | Create the database first and select it before importing the SQL. |
| SQL import fails at a foreign key | Check target MySQL version, table import completion and orphan data; do not suppress FK validation. |
| Login fails | Verify `customers`, `employees`, `auth_sessions`, account active flags, password hash compatibility and session cookie behavior. |
| Upload/download returns 503 | Set `SOBHAKRITA_UPLOAD_DIR` to a persistent private writable path. |
| Document metadata exists but file is missing | Restore matching binary files from the original private storage backup using their exact stored names. The uploaded ZIP has no document binaries. |
| Email does not send | Check SMTP host/port/TLS/user/password, outbound SMTP policy, SPF/DKIM and application logs. |
| Notifications remain queued | Set `ENABLE_BACKGROUND_JOBS=true` on one production worker and confirm SMTP works. |
| Duplicate reports/emails | Ensure background jobs are disabled in preview and enabled in only one production process. |
| Scheduled jobs are late | In-process timers only run while the app process is active; use a supported external scheduler if uptime/scheduling guarantees are insufficient. |

## 10. Deployment order

1. Back up the current application, database and private file storage.
2. Confirm the GoDaddy product and target MySQL version.
3. Create a new empty dedicated MySQL database and restricted user.
4. Import only `godaddy_complete.sql`.
5. Verify 59 tables, 95 foreign keys and all validation queries.
6. Configure database and cryptographic secrets; rotate exposed credentials safely.
7. Configure a persistent private storage location and restore the existing document binaries.
8. Upload the application ZIP with `package.json` at its root.
9. Install dependencies/build using GoDaddy's flow (or `npm ci` on cPanel).
10. Configure preview secrets with background jobs disabled.
11. Test the preview with a separate/staging database if available; do not test destructive migrations against production data.
12. Configure publish secrets and set `ENABLE_BACKGROUND_JOBS=true` only for the single production worker.
13. Attach the hosting plan and publish.
14. Verify database connectivity, login, authorization, all critical workflows, uploads/downloads, SMTP and scheduled tasks.
15. Monitor logs and complete `POST_DEPLOYMENT_CHECKLIST.md`.
