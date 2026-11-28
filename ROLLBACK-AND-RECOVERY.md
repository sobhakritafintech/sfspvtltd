# Rollback and recovery guide

This guide separates code rollback, database recovery and private-file recovery.

## Before deployment

- Keep the original ZIP and the supplied database export in secure backup storage.
- Back up the current GoDaddy database and all private document binaries.
- Do not import `godaddy_complete.sql` into an existing live database. It is a clean-install file for a new empty database.
- Record current environment variable names and hosting variant; do not store secret values in screenshots or tickets.

## A. Code-only deployment rollback

1. Stop/revert the latest deployment in GoDaddy or upload the previous known-good source ZIP.
2. Restore the previous `package.json` and lockfile together.
3. Restore the prior startup/runtime settings and environment variable values from your secure records.
4. Restart the application.
5. Verify the public site, health endpoint, login and core APIs.

A code rollback does not reverse database schema/data changes.

## B. Database import or migration problem

1. Stop application writes to the affected database.
2. Identify the exact database into which the SQL was imported.
3. Restore the pre-import backup into a separate recovery database first, where possible.
4. Verify recovered tables, rows and foreign keys before changing the production app's `DB_NAME`.
5. Do not import the backup over a database until you have confirmed what current records would be overwritten.
6. If no backup exists, contact GoDaddy promptly about server-side backup recovery.

Because `godaddy_complete.sql` is intended for an empty database and does not drop tables, a failed import may leave a partially created schema. Do not rerun blindly; create a new empty recovery database and repeat only after diagnosing the failure.

## C. Private document recovery

1. Stop document uploads while storage is unavailable.
2. Restore the old private-storage backup, preserving exact stored filenames and the subdirectories `avatars`, `career-resumes`, `career-documents`, `career-preoffer-documents` and `hr-documents`.
3. Set `SOBHAKRITA_UPLOAD_DIR` to the restored private path.
4. Verify a sample download for each document class through the authenticated API.
5. Never restore private documents into `public/assets` or another public static directory.

The uploaded source ZIP contains only empty storage placeholders; it is not a document backup.

## D. Environment/key recovery

- If a DB or SMTP credential from the uploaded archive was active, rotate it in GoDaddy and update the app secrets.
- Do not change `APPLICATION_PII_ENCRYPTION_KEY` without re-encrypting existing ciphertext or confirming no records depend on it.
- Do not change `CAREER_IDENTITY_HMAC_KEY` without a plan to preserve candidate duplicate matching.
- Rotating `OTP_HMAC_SECRET` invalidates pending OTP challenges; users can request new codes.

## Safest path before first production deployment

Keep the existing live application/database unchanged. Import `godaddy_complete.sql` into a separate new database, deploy to preview, verify all workflows and storage, and only then schedule the production cutover.
