# Sobhakrita Fintech Solutions — Node.js + MySQL

This is a single CommonJS Node.js application. PHP is not required. The Node.js server serves the public website, customer/employee/admin portals and backend APIs. MySQL stores accounts, applications, assignments, document metadata, queries, notifications and audit records.

## Architecture

- `server.js` — native Node.js HTTP server, public pages, website forms, chat routes, dynamic banners and scheduled worker startup.
- `node-api.js` — portal APIs, MySQL access, sessions, authentication, authorization, application/query/document operations, employee/HR/recruitment and lead workflows.
- `node-admin.js` — trusted-terminal-only first administrator setup; no public bootstrap endpoint.
- `config.js`, `.env.example` — shared configuration and safe environment template.
- `logger.js` — structured logging.
- `sobhi-customer.js`, `data/chat-faqs.txt` — customer assistant FAQ and conversation logic.
- `services/notification-service.js` — email delivery and transactional notification outbox.
- `portal/` — customer, employee and administrator pages.
- `private-storage/` — empty folder placeholders. Production requires a persistent private path configured through `SOBHAKRITA_UPLOAD_DIR`.
- `godaddy_complete.sql` — the only SQL file in this prepared package.

Account tables are `customers` and `employees`. Employee roles are `employee` and `admin`.

## Environment

Configure these in GoDaddy secrets/environment settings or in a local ignored `.env` file:

```dotenv
DB_HOST=your-mysql-host
DB_PORT=3306
DB_NAME=your-dedicated-database
DB_USER=your-database-user
DB_PASSWORD=your-database-password
NODE_ENV=production
```

See `.env.example` for the complete list, including cryptographic keys, SMTP, private storage and worker settings. Never upload `.env` or commit real credentials.

## Database

`godaddy_complete.sql` is a consolidated clean-install script for a **new empty dedicated database**. It contains 59 tables, source export data and required default reference records. It is not an in-place upgrade script and must not be imported over a live database. The original source SQL files were intentionally consolidated and removed from the prepared deployment package so there is exactly one SQL file.

Confirm the GoDaddy MySQL engine/version before import. Recommended target: MySQL 8.0.16+ with InnoDB. The application uses JSON functions and `FOR UPDATE SKIP LOCKED`.

## Local quick start

1. Install Node.js 22 and MySQL 8.0.16+.
2. Extract the project and open a terminal in the folder containing `server.js` and `package.json`.
3. Run `npm ci`.
4. Create an empty local database and import `godaddy_complete.sql`.
5. Copy `.env.example` to `.env`; set the local DB credentials and required keys.
6. Set `ENABLE_BACKGROUND_JOBS=true` only if you intentionally want to test scheduled tasks locally.
7. Run `npm start` and open `http://localhost:3000`.
8. Follow `FIRST-ADMIN-SETUP.md` only if the imported database has no existing administrator.

See `LOCAL-SETUP-WINDOWS.md` for detailed Windows instructions.

## GoDaddy deployment

See `GODADDY_DEPLOYMENT_GUIDE.md`. Confirm whether the account uses the new GoDaddy Node.js Hosting product or legacy cPanel Node.js Application Manager. Configure the correct environment variables, import the SQL into an empty database, configure persistent private storage, then deploy and verify the application.

## Important production notes

- The original uploaded `.env` and `.env.example` contained credential-like values. The prepared package excludes `.env` and replaces `.env.example` with placeholders. Rotate exposed DB/SMTP credentials. Do not rotate PII/HMAC keys blindly if existing data depends on them; follow the key-rotation warning in `COMPATIBILITY_REPORT.md`.
- The supplied ZIP does not contain actual uploaded document binaries. Restore those files from the original private storage backup, preserving stored filenames.
- Production document operations require `SOBHAKRITA_UPLOAD_DIR` to point to persistent private storage. Do not use `public/assets` for personal documents.
- `ENABLE_BACKGROUND_JOBS` defaults to false. Enable it only on the single production worker; keep it false in GoDaddy preview.
- No live MySQL import or GoDaddy end-to-end test was performed in this environment. Complete `POST_DEPLOYMENT_CHECKLIST.md` before go-live.

## Audit documents

- `PROJECT_INVENTORY.md`
- `COMPATIBILITY_REPORT.md`
- `DATABASE_AUDIT.md`
- `CODE_CHANGES.md`
- `GODADDY_DEPLOYMENT_GUIDE.md`
- `POST_DEPLOYMENT_CHECKLIST.md`
- `ROLLBACK-AND-RECOVERY.md`
