# Customer portal visual and account-menu update

## Files in this patch
- `portal/portal.js`
- `portal/portal.css`
- `portal/customer.html`
- `portal/employee.html`
- `portal/admin.html`
- `portal/login.html`
- the trusted `node-admin.js` CLI
- `tests/customer-portal-ux.test.js`

## Changes
- Customer navigation no longer has Profile in the left sidebar.
- Customer sign-out is removed from the left sidebar.
- Customer profile control in the top-right opens an accessible menu with Profile and Sign out.
- Profile selection continues to open the existing profile view.
- Sign out continues to use the existing authenticated logout endpoint and redirects to the public home page.
- Support landing page has a stronger visual hierarchy, clearer support actions, improved request-history section and responsive styling.
- Support conversation view has a dedicated header, message history styling that distinguishes customer messages from team replies, reply composer and contextual status panel.
- Updated portal asset versions to `20261120h` to prevent old CSS/JS being served from cache.
- No API, database, authentication, document, notification or support workflow changes were made.

## Validation performed
- `node --check portal/portal.js` — passed
- `node tests/customer-portal-ux.test.js` — passed
- `node tests/sobhi-support.integration.test.js` — passed
- `node tests/account-architecture.test.js` — passed
- `node tests/sobhi-customer.test.js` — passed
- `node tests/special-days.test.js` — passed

Live browser and production-host validation have not been performed.
