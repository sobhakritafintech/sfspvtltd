# Application overview: document upload and support requests

## What was missing

- The application overview showed an Uploaded Documents table and a Documents to Provide table, but customers could only upload against a document request. There was no general application-specific upload form.
- The application overview listed existing open support requests, but had no form to create a new request from that application.
- The global New Support Request workflow already existed and accepted an optional `applicationId`; the API already persisted `queries.application_id`. The per-application UI was missing, not the underlying ticket model.

## Implemented

1. Added an application-specific additional document form on application overview. It collects category, document name and PDF/JPG/PNG file (8 MB maximum).
2. Added `documents.application_id` to associate these additional files directly with an application while preserving `request_id` for advisor-requested documents.
3. Application detail API now returns direct application documents, and the overview lists them with download and existing delete controls.
4. Direct application uploads are stored in the existing private document storage, audited, and written to customer-visible application history.
5. Direct uploads are blocked for applications marked Closed or Withdrawn.
6. Added a per-application support request form with subject, category and message. It posts to the existing `create-query` action with the selected application ID.
7. The API validates that the application belongs to the signed-in customer before accepting the ticket. The ticket is saved in `queries` and its initial message in `query_messages`, with the usual SFSQ reference.
8. The Open support requests table remains on the application overview and opens the request conversation.
9. Success messages now display after the application overview refreshes.

## Existing database migration

Back up the database, then run `database/migration-application-linked-documents.sql` once. This adds the nullable `documents.application_id` foreign key and index. Existing request-linked documents are unaffected.

Fresh installs receive this column from `database/schema-fresh-install.sql` (and the legacy schema definition was updated as well).

## Verification

- `node --check node-api.js`
- `node --check portal/portal.js`
- `node tests/customer-portal-ux.test.js`
- `node tests/document-upload-multipart.test.js`
- `node tests/account-architecture.test.js`
- `node tests/sobhi-customer.test.js`
- `node tests/special-days.test.js`
- Full `npm test` suite

The tests use mocked database connections where applicable. They do not replace a final upload and support-request test against the customer's GoDaddy database.
