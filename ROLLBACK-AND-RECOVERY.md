# Rollback and recovery guide

This guide covers reverting the recent Sobhakrita redesign/deployment changes safely. It deliberately separates code rollback from database rollback.

## Before starting

- Do not delete the original ZIP, current GoDaddy project files, or database export.
- Do not import `database/SFS-COMPLETE-FRESH-INSTALL.sql` into a database with data you need.
- Changing the Node.js code does not automatically reverse a database schema import.

## Scenario A — You only changed GoDaddy environment variables

1. Open GoDaddy's Node.js application settings.
2. Record the current values' names and deployment state. Do not put passwords into screenshots or tickets.
3. If you changed `DB_NAME` to a newly created database, decide whether to keep it for the new app or restore the prior database name for the prior app.
4. Restore the previous `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` values from your own secure record/GoDaddy database settings. Do not guess a password; reset it in GoDaddy if necessary and update the old app consistently.
5. Redeploy/restart the Node.js application and check its logs.

If you did not change a value, leave it unchanged. The green `DEPLOYED` marker is not a backup of the previous value.

## Scenario B — You uploaded the redesigned package but have not imported the new SQL

1. Stop the Node.js application in GoDaddy's interface if the app is currently serving traffic.
2. Restore the previous project files from your own backup or redeploy the exact prior GitHub commit/release.
3. Restore the previous `package.json` and lockfile together; then reinstall dependencies if the host requires it.
4. Restore the prior startup file and environment variables if you changed them.
5. Restart the application and test the public website, chat, banner endpoint, contact forms, and any previously working APIs.

Do not use the Node-only package with the previous PHP-dependent deployment unless you intentionally complete the backend switch.

## Scenario C — You imported `database/SFS-COMPLETE-FRESH-INSTALL.sql` into a database

The SQL script drops/recreates the Sobhakrita tables it owns. Code rollback does **not** restore those records.

1. Stop application writes to the affected database.
2. Identify the exact database into which you imported the script.
3. If you exported that database before import, use GoDaddy's Import SQL facility to restore the backup into a separate recovery database first, if possible.
4. Verify the recovered tables and records in the recovery database before pointing any live app at it.
5. If the old database contained unrelated tables, verify they remain intact; the script does not issue `DROP DATABASE` and only drops its listed application tables.
6. If there is no backup, the deleted application records cannot be reliably reconstructed from this code package. Contact GoDaddy support promptly to ask whether a server-side database backup can be restored.

Do not import an old backup over the current live database until you have confirmed which data would be overwritten.

## Scenario D — You created a first administrator in the new database

The account is stored in the new `employees` table. To revert, you may leave it in the isolated new database while deciding whether to keep the redesign. If removing it is necessary, verify the account ID and database first; never delete an administrator from an unknown/shared database. If the new schema is discarded, use the database backup/recovery process above.

## Safest path if you have not deployed anything yet

Keep the current GoDaddy app and database unchanged. Use the Node-only ZIP locally with a separate local MySQL database, test it, and only then decide whether to switch production. No GoDaddy rollback is necessary if no production files, settings, or database have been changed.
