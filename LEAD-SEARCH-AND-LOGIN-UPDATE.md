# Lead search, navigation and portal polish update

## Implemented

- Replaced the employee Leads page's search-navigation tile with an inline search field.
- Added debounced live search suggestions using the existing staff-only application search endpoint.
- Selecting a suggestion opens the full application detail page.
- Added a conditional **View all** action when multiple matches are returned; it opens the searchable application-results page with the term prefilled.
- Added a bottom-aligned compact Back button on employee application details.
- Preserved the originating Leads/search-results view and search term when returning from an application.
- Added history-state handling for browser Back/Forward navigation to application details.
- Matched support-request reference numbers to the existing application/lead reference styling.
- Added a dedicated Contact Details section to Profile.
- Changed Emergency contact Relationship to a dropdown.
- Refined the calendar year selector and employee lead-search dropdown styling.
- Normalized customer/employee login email matching and made phone matching tolerant of country-code prefixes by matching the final ten digits. Password verification and active-account checks remain mandatory.

## Validation

- `node --check portal/portal.js` passed.
- `node --check node-api.js` passed.
- Full `npm test` suite passed after using the project's existing installed dependencies.
- The integration tests exercise portal API workflows; no live production customer credentials or production database were available for a real customer login test.

## Remaining work requiring a dedicated data-edit workflow

Application detail sections currently render from persisted application payloads, and the API does not expose a role-authorized update action for editing those original submitted fields. Adding decorative Edit buttons without a secure save endpoint would risk showing unsaved changes as if they were persisted. A follow-on change should define editable fields and status-based edit permissions, preserve encrypted applicant PII, validate changes server-side, and write an audit-history entry before exposing section-level Edit/Save controls to customers and employees.

The login 401 still correctly applies when the account is inactive, the account type is wrong, or the supplied password does not match. The phone/email normalization above fixes common identity-format mismatches; it cannot activate an account or reset an unknown password.
