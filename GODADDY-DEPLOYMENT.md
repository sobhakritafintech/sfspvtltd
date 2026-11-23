# GoDaddy deployment â€” Node.js only

This project is designed to run as a single Node.js application. It does not require PHP or a PHP runtime. GoDaddy must support the Node.js application feature and permit outbound connections from the app to your MySQL database.

## Before changing production

1. Download a backup of the current project files and export the current database using GoDaddy's Export SQL interface.
2. Do not overwrite your current live project until the new package has passed local testing.
3. Create a separate, dedicated MySQL database for the redesigned Sobhakrita application if your hosting plan permits it. This is safer than reusing an existing database.
4. Keep any existing database and website until you have verified the new deployment.

## 1. Import the fresh schema

1. In GoDaddy hosting, open the MySQL database management screen.
2. Create a new database and database user if permitted, and grant that user access to the new database.
3. Select the new database and use **Import SQL** to upload `database/schema-fresh-install.sql`. This fresh-install schema includes the persistent `auth_sessions` table.
4. Use **Browse Tables** and confirm the new tables exist, including `auth_sessions`.
5. Do not run the script against a database containing unrelated tables or data you need. It drops/recreates the Sobhakrita application tables listed in the script, but does not drop the database itself.

For an existing production database, do **not** import the destructive fresh-install schema. Back up the database, then import `database/migration-auth-sessions.sql` once before deploying the updated Node code. Existing customers will need to sign in again after this session-store change.

## 2. Configure the Node.js app

1. Open GoDaddy's Node.js application configuration.
2. Set the application root to the extracted project directory containing `server.js` and `package.json`.
3. Set the startup file to `server.js`.
4. Use a supported Node.js LTS version compatible with the package dependencies.
5. Configure these environment variables using the values GoDaddy provides:
   - `DB_HOST`
   - `DB_PORT`
   - `DB_NAME`
   - `DB_USER`
   - `DB_PASSWORD`
   - `NODE_ENV=production`
6. The names must match exactly. The app uses `DB_*`, not `SOBHAKRITA_DB_*`.
7. Do not place credentials in frontend files, source control, public `.env` files, or screenshots. Do not share credentials in chat.

The green `DEPLOYED` label in the GoDaddy UI indicates environment variable deployment, not a successful database connection. Verify connectivity after starting the app.

## 3. Upload and install

1. Upload/extract the complete ZIP into the Node.js application root. The Node server blocks direct requests for legacy `.php` files; do not enable a separate PHP handler for the portal API routes.
2. Use GoDaddy's dependency installation action if provided, or SSH/terminal from the app root and run `npm install`.
3. Start/restart the Node.js application using the GoDaddy interface.
4. Open the website and test `/api/health/database`. A successful response contains `ok: true` and `database: true`.
5. If health fails, check the application logs and confirm database host, port, database name, grants, and credentials.

## 4. Private document storage

Set `SOBHAKRITA_UPLOAD_DIR` to a writable directory outside the public web root if your hosting plan allows it. If you cannot place files outside the web root, ask GoDaddy support how to configure private storage and deny direct access. Document downloads must go through the authenticated `/api/documents?id=...` endpoint. Do not publish direct document URLs.

## 5. Create the first administrator

The safest method is to run the bootstrap script from a trusted terminal with the production `DB_*` variables set for the target database. If GoDaddy offers SSH/terminal, run `npm run setup:first-admin` from the app root after setting `SOBHAKRITA_INITIAL_ADMIN_NAME`, `SOBHAKRITA_INITIAL_ADMIN_EMAIL`, `SOBHAKRITA_INITIAL_ADMIN_PHONE`, and `SOBHAKRITA_INITIAL_ADMIN_PASSWORD` in that terminal environment. Clear the temporary variables afterward.

If GoDaddy does not provide a trusted terminal, create the first administrator locally only if you can securely run the script against the production database without exposing credentials. Otherwise ask GoDaddy support whether SSH/Node CLI is available. Do not create a public bootstrap endpoint or use an unauthenticated web page to create admins.

## 6. Verify after deployment

- `/` loads the public website.
- `/api/health/database` reports a database connection.
- `/login.html` loads.
- First admin can sign in and change the temporary password.
- Admin can create/deactivate an employee.
- Employee can sign in and change their temporary password.
- Customer registration and login work; authenticated sessions survive a Node process restart because session records are stored in MySQL.
- Customer can ask Sobhi a company/loan FAQ question in the portal and receive a persisted Sobhi reply.
- Customer application submission returns a reference number.
- Admin assignment and employee access are restricted correctly.
- Document upload/download/review work with harmless test files.
- Query creation and messaging work.
- Customer cannot access another customer's application; employee cannot access another employee's assigned application; employee cannot access admin-only actions.
- Logs do not expose passwords, hashes, or private document contents.

## 7. Deployment types

- **Initial database setup:** import `schema-fresh-install.sql` once into the dedicated new database.
- **Initial application deployment:** upload the project, install dependencies, configure environment variables, start the app, create the first admin, and run functional tests.
- **Subsequent code-only deployment:** back up changed files as needed, upload the new code, install dependencies if `package.json` changed, restart the Node app, and run smoke tests. Do not re-import the fresh-install SQL for code-only deployments.

## Troubleshooting

- HTTP 503 / database not configured: verify `DB_*` names and redeploy environment settings.
- MySQL access denied: correct the database user grants and credentials.
- Health endpoint works but portal login fails: verify that the `customers`/`employees` tables and `auth_sessions` table exist, then check the `sfs.sid` cookie in the browser Network panel.
- Portal chat saves the customer message but no reply appears: confirm `GEMINI_API_KEY` is configured and inspect the Node application log for `[sobhi-customer]`; when Gemini is unavailable, the portal answer service falls back to a matching FAQ response.
- Node startup fails: inspect GoDaddy application logs and confirm the startup file is `server.js`.
- `npm install` failure: verify supported Node version and review logs for dependency errors.
- App works locally but not on GoDaddy: confirm the Node app's working directory, `PORT` handling, environment variables, and filesystem permissions.


## Employee resignation/offboarding update

For an existing installation, back up the database and run `database/migration-employee-resignation-offboarding.sql` before deploying the updated portal and Node.js service. This migration creates the resignation workflow and application assignment-history tables without dropping existing records. Do not import `schema-fresh-install.sql` into an existing production database. The Node.js service runs due offboarding and delayed credential cleanup checks every five minutes.
