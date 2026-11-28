# Local setup on Windows — Node.js + MySQL

PHP/XAMPP/Apache are not required.

## 1. Install Node.js and MySQL

Use Node.js 22 and MySQL 8.0.16+ (or a separately verified compatible version). Check:

```powershell
node --version
npm --version
mysql --version
```

## 2. Install the application

Extract the prepared ZIP and open PowerShell in the folder containing `server.js` and `package.json`:

```powershell
npm ci
npm run build
```

## 3. Create and import a new local database

Create an empty local schema and a restricted local database user. Import the single file `godaddy_complete.sql` into that empty schema using MySQL Workbench or the MySQL client.

Do not import the original SQL files separately; they are not included in the prepared package. Do not run the clean-install script over a database containing records you need.

Verify the engine:

```sql
SELECT VERSION(), @@version_comment;
```

## 4. Configure environment variables

```powershell
Copy-Item .env.example .env
notepad .env
```

Set local `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, the three independent cryptographic keys, and SMTP values if email testing is needed. Use test-only credentials. Configure `SOBHAKRITA_UPLOAD_DIR` to a writable private local directory outside the public project root.

For local scheduled-job testing only, set:

```powershell
$env:ENABLE_BACKGROUND_JOBS = "true"
```

Do not enable workers in a preview instance sharing a production database.

## 5. Start and verify

```powershell
npm start
```

Open `http://localhost:3000`. In another PowerShell window:

```powershell
Invoke-RestMethod http://localhost:3000/api/health/database
```

Expected response includes `ok : True` and `database : True`.

## 6. First administrator

Only if the imported database has no administrator, use the trusted-terminal-only process in `FIRST-ADMIN-SETUP.md`. Do not create a second admin if the export already contains an admin account.

## 7. Test workflows

Use non-sensitive test data and exercise the post-deployment checklist. In particular, test customer/employee isolation, branch/regional scopes, application assignment, HR/recruitment workflows, file upload/download and SMTP notifications.

## Troubleshooting

- Database not configured: verify all `DB_*` values.
- Access denied: check local DB user grants.
- Unknown database: create/select the database before importing.
- SQL import failure: inspect the first failing statement and target engine version; do not disable FK validation to force it.
- Port in use: set `$env:PORT = "3001"` before `npm start`.
- Document route returns 503: configure `SOBHAKRITA_UPLOAD_DIR`.
