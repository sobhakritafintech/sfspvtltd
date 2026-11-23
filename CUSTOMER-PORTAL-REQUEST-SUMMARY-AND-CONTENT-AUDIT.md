# Customer portal: request summary and content audit

## Request conversation improvements

- Added a responsive right-side **Request summary** panel on the request conversation view.
- Summary includes request reference, category, linked application (or an explicit not-linked label), priority, date raised, and last updated.
- Desktop uses a two-column layout; tablet/mobile stacks the summary below the conversation.
- Conversation messages retain sender name and timestamp and now include a plain-language role label: **You**, **Customer**, or **Sobhakrita team**.
- Empty conversation history has a clear empty state.
- Closed customer requests show a clear explanation instead of an active reply form; customers are directed to raise a new request if they still need help.

## Explaining the example message

A line such as “Karthik P · 21 Nov 2026, 3:12 am · hello testing what is being rendered here” is a message stored in the support conversation. It is not a generated request summary or a system instruction. The portal displays the saved message content as entered. If it is test data, remove it through the appropriate data-management process; this UI change does not delete customer conversation records.

## Customer-facing content review

Reviewed customer-facing wording and helper text across Home, Applications, New Application, Application Overview, Documents, Support, New Support Request, Request Conversation, Profile, notification panel, and Sobhi chat entry points.

Specific refinements in this pass:
- Removed the unverified promise that an advisor would call within one working day. Confirmation now says the team will review the enquiry and contact the customer using the account details.
- Added a concise disclosure beside the new-application submit action: an enquiry is not an approval and any offer/cover is subject to the lender's or insurer's eligibility checks and terms.
- Clarified that only the customer's own applications appear in the support-request selector.
- Clarified that document uploads should be made from the relevant application's **Add a document** action, while document-related questions belong under **Documents & Verification**.
- Added accepted formats and the 8 MB limit beside the application-linked file picker, matching the API validation.
- Kept guidance close to the action it explains rather than placing important instructions in distant page-level notices.

## Files changed

- `portal/portal.js`
- `portal/portal.css`
- `portal/customer.html` (cache-busting version)
- `tests/customer-portal-ux.test.js`

No database migration is required for these UI/content changes.

## Validation

- `node --check portal/portal.js`
- `node --check node-api.js`
- `npm test` — all 9 test suites pass.

A live browser walkthrough and production GoDaddy verification have not been performed in this environment.
