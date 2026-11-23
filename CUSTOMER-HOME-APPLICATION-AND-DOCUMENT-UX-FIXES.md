# Customer Home, applications and document actions update

## What changed

- Reworked the customer Home welcome panel to use the same warm, light visual language as the surrounding cards instead of a visually disconnected dark banner.
- Replaced the generic welcome copy with a single concise signed-in greeting and clear primary actions.
- Added five interactive summary metrics: Total applications, Active, Closed, Open requests and Documents to upload.
  - Total applications and Active open the application list with the appropriate filter.
  - Closed opens the application list filtered to the explicit `Closed` status.
  - Open requests opens the support-request list.
  - Documents to upload opens the document area.
- Added a distinct Closed metric to the customer dashboard API. It counts only records whose status is exactly `Closed`; Approved, Rejected and Withdrawn remain final outcomes but are not mislabeled as Closed.
- Rebuilt recent application rows as a consistent responsive grid. Product/reference, type, status, submission date and View details now align in predictable columns; mobile layouts stack the information cleanly.
- Restored Delete actions in the document library and application-specific uploaded-document table.
- Added an authenticated `DELETE /api/documents?id=...` operation. Customers can delete only their own documents. Accepted requested documents are protected; deleting a not-yet-accepted requested upload resets its request to `Requested` so the customer can upload a replacement.
- Added confirmation before deletion and refreshes the affected view after success.

## Validation performed

Passed:
- `node --check portal/portal.js`
- `node --check node-api.js`
- `node tests/customer-portal-ux.test.js`
- `node tests/document-upload-multipart.test.js`
- `node tests/account-architecture.test.js`
- `node tests/sobhi-customer.test.js`
- `node tests/special-days.test.js`
- `node tests/google-apps-script-smoke.test.js`

Not performed: live browser visual QA, GoDaddy production MySQL integration, and real document delete/upload against production storage. Those require the deployed environment and a test customer account.

## Deployment notes

- Back up the current project and database first.
- Deploy the full project ZIP while preserving `.env` and the existing private document-storage directory.
- No new table or column is introduced by this update. The DELETE endpoint uses the existing `documents`, `document_requests`, and audit-log structures.
- Test deletion with a personal-library document and a document-request upload. Confirm an Accepted document cannot be deleted.
