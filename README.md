# Sobhakrita Fintech Solutions — Node.js + MySQL

This project is deployed as **one Node.js application**. PHP is not required. The Node.js server serves the public website, customer/employee/admin portal, and backend APIs. MySQL stores accounts, applications, assignments, documents metadata, queries, notifications, and audit records.

## Architecture

- `server.js` — Node.js HTTP server, public pages, existing contact/chat functionality, and dynamic banners.
- `node-api.js` — Node.js portal APIs, MySQL access, sessions, authentication, authorization, application/query/document operations.
- `node-admin.js` — trusted-terminal-only first administrator setup.
- `database/SFS-COMPLETE-FRESH-INSTALL.sql` — destructive fresh schema installer. Drops only the listed Sobhakrita application tables, not the database itself.
- `database/INSERT-MANAGING-DIRECTOR.sql` — optional single-statement seed for Shalini Peddineni; replace the email and phone placeholders before executing.
- `portal/` — customer, employee, and administrator pages.
- `private-storage/` — private uploaded documents; keep outside public hosting when the GoDaddy account permits it.

Account tables are `customers` and `employees`. Employee roles are `employee` and `admin`. There is no `users`, `staff_users`, or `staff_accounts` account table.

## Environment variables

Configure these in GoDaddy's Node.js application settings and locally in an ignored `.env` file:

```dotenv
DB_HOST=your-mysql-host
DB_PORT=3306
DB_NAME=your-dedicated-database
DB_USER=your-database-user
DB_PASSWORD=your-database-password
NODE_ENV=production
```

Never commit `.env`, credentials, or real customer documents. The application reads the `DB_*` names shown above.

## Windows quick start

1. Install Node.js LTS and MySQL 8 or compatible MariaDB.
2. Extract the ZIP and open PowerShell in the extracted `sfspvtltd` folder.
3. Run `npm install`.
4. Create a dedicated local database and import `database/SFS-COMPLETE-FRESH-INSTALL.sql` using MySQL Workbench.
5. Copy `.env.example` to `.env` and fill in local DB values.
6. Run `npm start`, then open `http://localhost:3000`.
7. Follow `FIRST-ADMIN-SETUP.md` to create the first administrator.
8. Run the production smoke checks in `GODADDY-DEPLOYMENT.md` after deployment. The QA test suite is excluded from the production ZIP.

See `LOCAL-SETUP-WINDOWS.md` for exact local setup instructions.

## GoDaddy deployment

Use the Node.js Application feature and select the folder containing `server.js` as the application root. Configure the five `DB_*` variables in the hosting environment. Import the schema into the dedicated Sobhakrita database using GoDaddy's Import SQL interface. Restart/redeploy the Node.js app after changing environment variables. See `GODADDY-DEPLOYMENT.md`. For a safe reversal plan, see `ROLLBACK-AND-RECOVERY.md`.

## First administrator

The first administrator is created from a trusted local terminal using `node node-admin.js` with `DB_*` and `SOBHAKRITA_INITIAL_ADMIN_*` environment variables. There is no public bootstrap endpoint. Temporary passwords must be changed at first login.

## Password recovery and notifications

Email-only OTP recovery and Google sign-in are supported by the current Node.js API. Configure the corresponding secrets and Google client ID in GoDaddy environment settings.

The consolidated SQL is for a new or intentionally reset dedicated Sobhakrita database only. It drops and recreates Sobhakrita-owned application tables. Do not import it into a database containing records you need to preserve.

## Validation

Run `node --check server.js`, `node --check node-api.js`, `node --check node-admin.js`, and `node --check portal/portal.js`. Live MySQL and GoDaddy end-to-end tests must still be run in the target environment; passing static checks does not prove production connectivity.

## Account reference details (KYC and employee bank details)

The fresh-install SQL includes `account_reference_details`. The portal stores entered Aadhaar and employee bank details only as encrypted account-reference data; it does not call UIDAI, a bank, NPCI, or an OTP provider and does not verify ownership or authenticity. Encryption uses `APPLICATION_PII_ENCRYPTION_KEY`. Keep that key configured and backed up securely. These values are sensitive personal/financial information; restrict database access and use HTTPS.
