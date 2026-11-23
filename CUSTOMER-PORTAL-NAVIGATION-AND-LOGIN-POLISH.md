# Customer portal navigation and login polish

## Changes

- Removed the redundant "Customer portal / Home" title panel from the customer utility header. The sidebar remains the primary section navigation.
- Kept Support and Notifications in the top-right utility area and made the signed-in profile chip a direct Profile action.
- Added a contextual Back control for customer sub-pages. It returns to the previous portal section, or Home when there is no previous section.
- Changed portal section navigation to use browser history (`pushState`) and added `popstate` handling so browser Back/Forward moves between portal sections rather than leaving the authenticated portal unexpectedly.
- Styled Delete as a restrained text action alongside Download, rather than as a filled/outlined button. Existing API ownership checks and accepted-document protection remain in place.
- Prefetched `/login.html` from the public site head and made the login link root-relative.
- Removed opacity-based cross-page transition effects from the login page, which could present as a flash/flicker during navigation. Login page elements are explicitly rendered at full opacity with no entry animation.
- Updated customer portal asset cache versions to `20261120e`.

## Validation performed

Passed:
- `node --check portal/portal.js`
- `node tests/customer-portal-ux.test.js`
- `node tests/document-upload-multipart.test.js`
- `node tests/google-apps-script-smoke.test.js`
- `node tests/sobhi-customer.test.js`
- `node tests/account-architecture.test.js`
- `node tests/special-days.test.js`

Not performed:
- Live browser visual verification and real hosted login timing.
- MySQL-backed integration tests or live GoDaddy verification.

The login change reduces avoidable page-load work and removes the fade that could look like flicker. Actual network latency still depends on hosting, browser cache, fonts and server response time.

## Deployment

Deploy the complete project directory. Preserve the production `.env`, database, and private document storage. Rebuild the public static pages using `build.ps1` on the Windows build environment so `src/partials/head.html` and `src/partials/header.html` changes are reflected in generated root HTML files. The included generated root HTML files have also been updated for immediate deployment.
