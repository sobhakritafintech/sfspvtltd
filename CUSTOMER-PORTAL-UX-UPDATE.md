# Customer Portal UX and Reliability Update

## Customer-facing changes

- Customer logo now routes to the portal Home view; it no longer sends an authenticated customer to the public home page.
- Customer navigation and page title use **Home**. The Home page greets the signed-in customer once using the first name from the authenticated profile; Sobhi’s initial chat greeting is also personalised.
- Browser Back opens a confirmation dialog. Confirming signs out and returns to the public home page; cancelling keeps the customer in the portal.
- After 15 minutes without customer interaction, a security dialog appears with a 60-second countdown. **Continue session** resets the inactivity timer; **Sign out now** or no response signs out. Activity is shared between portal tabs in the same browser.
- Customer sign-out returns to the public home page.

## Sobhi conversation improvements

- “How can you help me?” now returns a clear, customer-friendly capability summary instead of the generic no-answer fallback.
- Application status responses use a short structured summary with application, reference number and current status, followed by a clear lender/insurer decision disclaimer.
- Chat markdown lists render as semantic, indented lists with consistent spacing.
- Application references show a copy control on hover/focus in chat, application lists, Home recent applications and application details.

## Documents

- Multipart parsing now distinguishes an empty file picker from an uploaded file and validates the selected document signature, extension and size.
- Validation errors are displayed inline where possible and do not clear the selected file from the current form.
- Personal document-library uploads now have a matching API path (`action=library`); previously the API always expected a document-request ID, which caused the “Select a document to upload” response for library uploads.
- Requested documents can be uploaded or replaced until accepted. The latest uploaded version is shown for each request.
- Application details now show uploaded files and outstanding document requests in separate tables.
- Application details also show open support requests linked to that application, and detail views now update the page heading rather than leaving the previous section title in place.
- Customer-facing empty-state wording has been revised to be clearer and less system-oriented.

## Notifications

- Notification popover is no longer clipped by the portal header and is more legible on smaller screens.
- Unread count is displayed on the notification icon, refreshes every 30 seconds while the page is visible, and is cleared when the notification panel is opened. The panel displays up to 100 recent notifications so the read action matches the visible list.
- Application assignment/status changes, employee document requests/reviews, employee replies and support-request status changes create customer notifications.
- Opening an application-linked notification navigates to that application; other support notifications open the Support area.

## Additional review fixes

- Removed a duplicate insertion of every application payload field in the application details renderer.
- Corrected whitespace/word-boundary handling in human-readable field labels.
- Added regression checks for customer navigation/session UX, document multipart parsing and Sobhi's help response.
- Corrected the site-check script's main-landmark test so it accepts valid `<main id="main" class="…">` markup.

## Validation performed

Passed locally:

- `node --check portal/portal.js`
- `node --check node-api.js`
- `node --check sobhi-customer.js`
- `node tests/special-days.test.js`
- `node tests/account-architecture.test.js`
- `node tests/sobhi-customer.test.js`
- `node tests/customer-portal-ux.test.js`
- `node tests/document-upload-multipart.test.js`
- `python3 tests/test-account-architecture.py`
- `python3 tools/check-site.py`

The MySQL-backed integration suite and live GoDaddy upload/notification tests were not run in this environment because the `mysql2/promise` dependency is not installed here and no live database connection is available. Run `npm ci` on the deployment environment before running the full `npm test` suite.

## Deployment notes

- Deploy the complete project ZIP and preserve the existing production `.env` values and private uploaded-document storage directory.
- No new database table or column is introduced by this UX update. The current application schema must already be the `schema-fresh-install.sql`-compatible schema used by the Node API (including `documents.customer_id`, `documents.category`, `documents.uploaded_by_type`, `documents.storage_path`, `documents.review_status`, and notification `user_type` / `is_read`).
- Restart the Node application after replacing files.
- Test with a real customer account: logo, browser Back cancel/confirm, 15-minute inactivity warning, 60-second timeout, PDF/JPG/PNG upload and invalid-file retention, notification count/read state, application details and related support requests.
