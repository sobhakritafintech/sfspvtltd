# First administrator setup â€” Node.js only

No PHP is used. The bootstrap script is a command-line operation and must never be exposed as a public URL.

## Prerequisites

- The fresh Sobhakrita schema is imported into the intended database.
- Node.js dependencies are installed.
- The `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` variables point to that database.
- You know the temporary admin name, email, phone, and password.

## Local Windows PowerShell

Open PowerShell in the project root, the folder containing `server.js` and `package.json`. Confirm `.env` points to the intended local database. Then run:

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

Replace the example values. Use a temporary password of at least 12 characters. Do not reuse a real account password. The script refuses to create a second bootstrap admin. It stores a Node-compatible scrypt hash, creates `role='admin'`, activates the account, and sets `must_change_password=1`.

## GoDaddy

If GoDaddy provides SSH/terminal access, run the same script from the Node app root with the production `DB_*` variables and the four `SOBHAKRITA_INITIAL_ADMIN_*` variables set only in that trusted terminal. Clear them afterward. If CLI access is unavailable, ask GoDaddy support whether Node.js CLI execution is supported. Do not create a public setup URL and do not run this script against your local database expecting it to create an account on GoDaddy.

## Login and verify

1. Open `/login.html`.
2. Select **Employee / Administrator**.
3. Sign in with the administrator email or mobile and temporary password.
4. Change the password when prompted.
5. Verify the admin portal loads and the Employees section can create an employee.
6. Create an employee with a temporary password and verify that employee is forced to change it at first login.

If the script says an administrator already exists, do not manually insert another admin. Use the existing administrator recovery process or investigate the database contents securely.
