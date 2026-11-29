# Sobhakrita Fintech Solutions — GoDaddy Node.js + MySQL

This is the Node.js application package for GoDaddy Node.js Hosting / AI App Hosting. It serves the public website, customer/employee/admin portals and APIs. MySQL stores application data and encrypted uploaded-file content.

## Main components

- `server.js` — native Node.js HTTP server, public pages, forms, chat routes and scheduled worker startup.
- `node-api.js` — portal APIs, authentication, authorisation, customer documents, employee HR documents, recruitment files and lead workflows.
- `node-admin.js` — trusted-terminal first-admin setup.
- `config.js`, `.env.example` — configuration and safe environment template.
- `logger.js` — structured application logging.
- `sobhi-customer.js`, `data/` — customer assistant content and logic.
- `services/notification-service.js` — email delivery and notification outbox.
- `portal/` — customer, employee and administrator portal pages.
- `GODADDY_FULL_INSTALL_WITH_BLOB.sql` — consolidated fresh-install SQL: the previous full dump plus the encrypted BLOB table. Import only into a new, empty database.
- `DATABASE_BLOB_MIGRATION.sql` — one-time non-destructive BLOB schema upgrade for a database already created from the MD-only RESET SQL.
- `GODADDY_SQL_IMPORT_README.txt` — explains which SQL file matches each database state.

## Document storage

Customer uploads, employee HR documents, candidate/pre-offer documents, career resumes and profile photos are encrypted by the Node.js application with AES-256-GCM and stored in MySQL `document_blob_contents`. They are retrieved through authenticated API endpoints with existing ownership/role checks. No private filesystem folder or `SOBHAKRITA_UPLOAD_DIR` is required.

The existing `documents` metadata row identifies the customer/application and review status. Its `id` is paired with `document_blob_contents.document_table='documents'` and the same `document_id`. Other document families use their corresponding `document_table` values.

## Environment

Configure GoDaddy environment variables/secrets using `.env.example` as a reference. Never upload a real `.env` file. Required database variables include `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`. The application also needs the cryptographic secrets and SMTP settings for the features you use.

The active document encryption key is `DOCUMENT_STORAGE_ENCRYPTION_KEY` when configured. If it is omitted, the app derives a separate document key from `APPLICATION_PII_ENCRYPTION_KEY`. Keep the active key stable and backed up securely. Losing/changing it makes stored files unreadable.

## Database import

Choose one path: (1) for a new, empty database, import `GODADDY_FULL_INSTALL_WITH_BLOB.sql`, which combines the previous full dump with the BLOB table; (2) for a database already created from the MD-only RESET SQL, import `DATABASE_BLOB_MIGRATION.sql` once. These files are alternatives, not consecutive steps. Never import the full-install SQL over a populated database and do not re-import the destructive RESET SQL. Read `GODADDY_SQL_IMPORT_README.txt` first.

## Deployment

1. Back up the current database.
2. Choose the correct SQL import path described above; do not run both SQL files.
3. Upload this ZIP with `package.json` at the ZIP root.
4. Use Node.js 22 and the `node server.js` start command.
5. Configure secrets in GoDaddy; do not upload `.env`.
6. Keep background jobs disabled in preview and enable them only for the single production worker if appropriate.
7. Test database health, login, customer upload/download/delete, employee HR documents, candidate documents/resumes and profile photos before accepting real customer files.

See `GODADDY_DEPLOYMENT_GUIDE.md` for the detailed deployment sequence.

## Validation and limitations

`npm run build` runs JavaScript syntax checks. Those checks pass in this package. A live GoDaddy deployment, live MySQL migration/import, SMTP delivery and end-to-end upload/download test have not been performed here. Existing binary files from any earlier filesystem storage are not automatically migrated; the database created from your MD-only RESET SQL starts without those previous document records/files.


### Enquiry journey and branch directory
The loan and insurance enquiry forms retain their seven existing stages in an automatically advancing vertical timeline with a 2-second stage interval, an arrival pulse and pause control. Their original service-specific document checklist and advisory notices are restored. The homepage CTA and partner logo marquee are shown only on `index.html`. The Contact page shows the Chittoor Corporate Office and reads active branch contact details from `organization_branches` and its linked `employees` manager record via `/api/public/branches`. These changes require no additional SQL migration beyond the BLOB migration already documented above.
