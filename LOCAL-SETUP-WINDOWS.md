# Local setup on Windows â€” Node.js only

This guide is for the Node.js version. **PHP/XAMPP/Apache are not required.** You need Node.js and MySQL.

## 1. Install or verify Node.js

Open PowerShell and run:

```powershell
node --version
npm --version
```

If either command is not recognized, install the current Node.js LTS release from https://nodejs.org/, close PowerShell, open a new window, and retry.

## 2. Install or verify MySQL

If MySQL Workbench is already connected to a local MySQL server, use that server. Otherwise install MySQL Community Server and MySQL Workbench. In Workbench, connect to the local instance.

## 3. Extract and install the project

Extract `sobhakrita-redesigned-complete.zip`. In PowerShell, change directory to the extracted project folder (the folder containing `server.js` and `package.json`):

```powershell
cd "C:\path\to\sfspvtltd"
npm install
```

Replace the sample path with your actual folder path. Do not run `npm install` from the parent folder.

## 4. Create a local database

In MySQL Workbench, create a schema named `sobhakrita` (or another name you choose). Prefer a dedicated local database user with privileges only on this schema. Do not use production credentials locally.

Open `database/SFS-COMPLETE-FRESH-INSTALL.sql` in Workbench and execute it while connected to the **new local Sobhakrita database**. This is destructive to existing Sobhakrita tables in the selected database. Back up first if any data matters. Verify that the tables include `customers`, `employees`, `applications`, `application_history`, `document_requests`, `documents`, `queries`, `query_messages`, `chat_sessions`, `chat_messages`, `notifications`, `audit_logs`, and `website_submissions`.

## 5. Configure the connection

Copy the example file and edit it:

```powershell
Copy-Item .env.example .env
notepad .env
```

Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to the local database values. Save `.env`. It is excluded from Git. Do not paste credentials into chat or commit `.env`.

## 6. Start the site

```powershell
npm start
```

Expected output should indicate the server is listening on the configured port (normally 3000). Open `http://localhost:3000`. Keep the terminal running while testing. Stop the server with Ctrl+C.

## 7. Check Node and database

In a second PowerShell window:

```powershell
Invoke-RestMethod http://localhost:3000/api/health/database
```

Expected result: `ok : True` and `database : True`. If not, verify `.env`, MySQL service status, database name, user grants, port, and password.

## 8. Create the first administrator

Set these environment variables in the same PowerShell window, using your own values:

```powershell
$env:SOBHAKRITA_INITIAL_ADMIN_NAME = "Your Full Name"
$env:SOBHAKRITA_INITIAL_ADMIN_EMAIL = "you@example.com"
$env:SOBHAKRITA_INITIAL_ADMIN_PHONE = "9876543210"
$env:SOBHAKRITA_INITIAL_ADMIN_PASSWORD = "Use-A-Strong-Temporary-Password"
npm run setup:first-admin
Remove-Item Env:SOBHAKRITA_INITIAL_ADMIN_NAME
Remove-Item Env:SOBHAKRITA_INITIAL_ADMIN_EMAIL
Remove-Item Env:SOBHAKRITA_INITIAL_ADMIN_PHONE
Remove-Item Env:SOBHAKRITA_INITIAL_ADMIN_PASSWORD
```

The script refuses to create another bootstrap administrator if an admin already exists. It writes a Node-compatible scrypt password hash and sets `must_change_password=1`. Use a temporary password of at least 12 characters. This script uses whichever database the `.env`/environment variables point to.

## 9. Test workflows

1. Open `/login.html` and sign in as Employee / Administrator using the bootstrap account.
2. Change the temporary password when prompted.
3. Create an employee from the admin portal and verify the employee is required to change the temporary password.
4. Register a customer from the login page.
5. Sign in as that customer and submit an application from the relevant application page.
6. Verify the application appears in the customer portal; assign it as admin; verify employee access.
7. Request a document and test upload/download/review using non-sensitive test files.
8. Create a support query and test replies and status updates.
9. Sign out and verify each account type cannot access the other portal's APIs.

## 10. Run automated checks

```powershell
node --check server.js
node --check node-api.js
node --check node-admin.js
node --check portal\portal.js
```

The production ZIP intentionally excludes automated QA tests. You must still manually exercise the workflows against the local MySQL database.

## Troubleshooting

- `Database is not configured`: verify all required `DB_*` values are set.
- `Access denied`: check MySQL username/password and grants for the selected database.
- `Unknown database`: create the schema and import the SQL first.
- Port already in use: close the other process or set `$env:PORT=3001` before `npm start`.
- Login fails after importing an administrator hash created by PHP: PHP password hashes are not supported by this Node-only setup script. Create the admin using `npm run setup:first-admin` instead.
- Upload failure: ensure the storage directory is writable and outside public web access where possible.
