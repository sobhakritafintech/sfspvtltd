# Portal copy, document library and application detail update

## UI and copy

- Changed the shared `.portal-muted` treatment from small, heavy, letter-spaced uppercase text to readable sentence-case supporting copy across customer, employee and admin portal views.
- Kept uppercase styling reserved for intentional eyebrow labels.
- Reworded the KYC disclaimer and application-document upload helper text to be concise and contextual.
- Removed the duplicate profile contact summary; name, email and mobile now appear together under the dedicated **Contact Details** section.

## Application details

- Replaced the separate **Uploaded documents** panel with a consolidated **Document library**.
- Eligible document rows now switch to **View** and **Remove** actions when a matching upload exists. View opens the stored PDF/image inline; removing an unaccepted document returns that row to its upload state.
- Added an **Other documents** upload area supporting multiple files. Files are uploaded one by one through the existing validated upload endpoint, with partial-success feedback if a later file fails.
- Added a **Disbursal documents** area and a staff-only upload action.
- Staff can view and remove documents attached to applications assigned to them. The API checks the employee/application assignment before deletion. Accepted requested documents remain protected.
- Staff see **Review requested documents** inside the document library workflow, with Accept / Needs replacement review actions. Customer-facing **Requested documents** remains scoped to the relevant application; the generic Documents page no longer duplicates application-specific requests.
- Kept the existing **Request a document** action for employees/admins so staff can ask for missing or unclear documents.

## Application information and support

- Reorganized submitted application details into **Residential address** and **Permanent address** subsections.
- Moved employer, employment, salary and work details into **Income details** and improved common field labels.
- Hid consent implementation metadata (consent version and timestamps) from the customer-facing application detail summary.
- Renamed the employee-side application support area to **Requests** and retained a clear linked-request table.
- Replaced the plain activity list with a compact application-history timeline for staff; customer details remain focused on application progress and actions.
- Added a compact bottom **Back to enquiries** action to employee/admin request details.
- Hid the generic customer back control when a page is opened directly, while retaining it after in-portal navigation.

## Lender and date handling

- Removed the floating/sticky lender panel layout. Lender processing now occupies a normal full-width panel consistent with the other application sections.
- Removed the redundant Access / View only and administrator-only explanatory copy. Non-admin staff see the lender name or the plain status **Not yet forwarded to a lender**.
- Standardized MySQL DATETIME parsing as UTC before rendering in the user's locale to avoid inconsistent request/application timestamps.

## Files changed

- `portal/portal.js`
- `portal/portal.css`
- `portal/customer.html`
- `portal/employee.html`
- `portal/admin.html`
- `portal/login.html`
- `portal/setup-admin.html`
- `node-api.js`
- `package.json`
- `tests/customer-portal-ux.test.js`
- `tests/account-reference-details.test.js`
- `tests/application-document-staff-access.test.js` (new)

## Validation

- `node --check portal/portal.js`
- `node --check node-api.js`
- `node --check server.js`
- `npm test`: all listed regression and mocked integration tests passed in the development test environment. The added employee-document test verifies inline file delivery and assignment-scoped document removal.
- Tests use mocked MySQL pools; no production database or real customer/employee credentials were accessed. A live authenticated browser pass against the deployment database is still required before release.

## Deployment

- No database migration is required for these changes.
- Keep the existing production `.env` and private document-storage directory.
- Install the declared npm dependencies during deployment; `node_modules` is not included in the source archive.
