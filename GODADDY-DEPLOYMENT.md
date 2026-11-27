# GoDaddy deployment — Node.js + MySQL

This release is a single Node.js application. PHP is not required.

## 1. Back up before resetting the database

1. Export the existing GoDaddy MySQL database before making any change.
2. Download a backup of the currently published website/application files.
3. Confirm that the selected database is dedicated to Sobhakrita. Do not use a database that contains unrelated applications or records you need.

## 2. Create the database schema

1. Open GoDaddy MySQL Database management and select the dedicated Sobhakrita database.
2. Open phpMyAdmin (or GoDaddy's SQL import tool) for that database.
3. Import `database/SFS-COMPLETE-FRESH-INSTALL.sql`.
4. This script is destructive: it drops and recreates the Sobhakrita application tables listed in the script. It does not drop the database itself or unrelated tables.
5. After import, confirm that the core tables `customers`, `employees`, `applications`, `auth_sessions`, `organization_regions`, `organization_branches`, `career_applications`, and `employee_onboarding_approvals` exist.

Do not run this fresh-install script as a code-update step or against a database whose data must be retained.

### Optional: create Shalini Peddineni as Managing Director

After the schema import, open `database/INSERT-MANAGING-DIRECTOR.sql`, replace the email and phone placeholders with Shalini's real contact details, and execute the single INSERT statement. It creates an active `admin` account with the business designation `Managing Director` and requires a password change at first sign-in.

The temporary password is provided separately in the deployment handover. Share it securely and change it immediately after the first login. Do not leave the email/phone placeholders unchanged.

## 3. Configure the Node.js application

1. Open GoDaddy's Node.js Application feature.
2. Set the application root to the extracted folder containing `server.js` and `package.json`.
3. Set the startup file to `server.js`.
4. Select a supported Node.js LTS release.
5. Configure the following environment variables in GoDaddy's application settings:

```dotenv
DB_HOST=your-mysql-host
DB_PORT=3306
DB_NAME=your-dedicated-database
DB_USER=your-database-user
DB_PASSWORD=your-database-password
NODE_ENV=production
```

Also configure optional/feature-specific secrets when those features are enabled:

- `APPLICATION_PII_ENCRYPTION_KEY` — stable 64-character hex key for encrypted KYC/account-reference data.
- `OTP_HMAC_SECRET` — stable random secret for password-reset OTP protection.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` — GoDaddy SMTP settings, if required by the account.
- `PUBLIC_BASE_URL=https://www.sobhakrita.com`
- `GOOGLE_CLIENT_ID` — Google Identity Services web client ID.
- `GEMINI_API_KEY` — if the AI chat integration is enabled.
- `CAREER_IDENTITY_HMAC_KEY` — stable random secret for career applicant identity matching.
- `SOBHAKRITA_UPLOAD_DIR` — writable private document storage path; prefer a directory outside the public web root.

Never upload `.env` or real private-storage documents. Never put credentials in HTML, JavaScript, source control or public folders.

## 4. Upload and install

1. Upload/extract the production ZIP into the Node.js application root.
2. Use GoDaddy's dependency installation action, or run `npm install` from the application root if SSH/terminal is available.
3. Start/restart the Node.js application.
4. The ZIP intentionally excludes `node_modules`; dependencies are installed from `package-lock.json`.

## 5. Create the first administrator

Use a trusted terminal and run `npm run setup:first-admin` with the production `DB_*` environment variables and these temporary environment values:

- `SOBHAKRITA_INITIAL_ADMIN_NAME`
- `SOBHAKRITA_INITIAL_ADMIN_EMAIL`
- `SOBHAKRITA_INITIAL_ADMIN_PHONE`
- `SOBHAKRITA_INITIAL_ADMIN_PASSWORD`

The initial password must be at least 12 characters. Remove the temporary password from the terminal environment immediately after setup. There is no public bootstrap endpoint. If GoDaddy does not provide a trusted Node.js terminal, ask GoDaddy support about SSH/CLI access rather than creating a public bootstrap page.

## 6. Production smoke checks

- `/` loads the public website.
- `/api/health/database` returns `ok: true` and `database: true`.
- `/login.html` loads and authentication works.
- First administrator can sign in and change the temporary password.
- Admin can create/deactivate employees and manage organization access.
- Customer registration/login and customer application submission work.
- Employee login, assignment access, leave requests and HR document workflows work.
- Customer and employee document upload/download work through authenticated API routes.
- Customer cannot access another customer's applications.
- Employee cannot access another employee's assigned applications or admin-only actions.
- `/database/SFS-COMPLETE-FRESH-INSTALL.sql`, `/node-api.js`, `/server.js`, `/package.json`, and `/data/chat-faqs.txt` return 404.
- Logs do not expose passwords, hashes, private document contents or environment secrets.

## 7. Subsequent code-only deployment

For code-only releases, back up the files, upload the changed application files, install dependencies if `package.json` changes, restart the Node.js application and repeat the smoke checks. Do not re-import the destructive fresh-install SQL.

## Troubleshooting

- HTTP 503 / database not configured: verify exact `DB_*` environment variable names and restart/redeploy the Node.js app.
- MySQL access denied: verify host, database name, user grants and password.
- Portal login fails: verify `customers`, `employees`, `auth_sessions`, and the `sfs.sid` cookie in the browser Network panel.
- Document upload/download fails: verify `SOBHAKRITA_UPLOAD_DIR` is writable and outside the public web root.
- AI chat unavailable: confirm `GEMINI_API_KEY`; the customer portal FAQ fallback uses `data/chat-faqs.txt`.
- Node startup fails: inspect GoDaddy application logs and confirm `server.js` is the startup file.
