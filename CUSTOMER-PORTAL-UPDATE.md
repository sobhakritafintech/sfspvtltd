# Sobhakrita Customer Portal Update

## Included changes
- Removed the customer portal's Back to Website link.
- Application references now open the application, with a separate View details action. Status remains a read-only status indicator.
- Application payload fields are presented as labelled, grouped details rather than raw JSON.
- Added a customer document library with category/name fields, secure upload and download, while preserving advisor-requested document uploads.
- Removed the redundant New request action from the empty requests-list state. The primary Support hero action remains.
- Added a customer-only visual refresh with responsive layouts, refined navigation, cards, typography, forms and tables.

## Existing database deployment
1. Take a database backup before changing the schema.
2. Upload the updated project files.
3. Import `database/migration-customer-document-library.sql` into the existing Sobhakrita database.
4. Confirm the PHP upload directory configured in the application remains outside the public web root and writable by PHP.
5. Clear GoDaddy/server/browser caches or hard-refresh the customer portal.
6. Sign in as a customer and test application details, advisor-requested document uploads, personal library uploads and downloads.

The migration is intended to be run once on an existing database. It makes `documents.request_id` nullable and adds the customer ownership and category columns required for standalone library files. Do not run it repeatedly.

## Fresh database installation
Use the updated `database/schema-fresh-install.sql`; it already includes the document-library columns and indexes. Do not run the existing-database migration after a fresh install.

## Upload restrictions
The existing secure upload validation is retained: PDF, JPG and PNG only, up to 8 MB per file. Files continue to be stored in the configured private upload directory and served through the authenticated document endpoint.

## Validation performed
- JavaScript syntax check (`node --check portal/portal.js`)
- PHP syntax checks (`php -l api/portal.php`, `php -l api/documents.php`)

A live database/browser test still needs to be performed on the hosting environment after the migration and upload.
