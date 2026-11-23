# Partner logo and customer account menu refinements

## Changes

- Standardized partner logo tiles to 158 x 76 px on desktop and 138 x 68 px on narrow screens.
- Applied `object-fit: contain`, consistent padding, borders and rounded corners so each partner mark remains fully visible without stretching.
- Switched Canara Bank, Chola Finance, IDFC FIRST Bank and Yes Bank to available SVG logo assets.
- Synchronized the decorative duplicate marquee group with the first group on all 25 pages containing the partner band.
- Removed Profile from the customer sidebar navigation.
- Removed Sign out from the customer sidebar.
- Added Profile and Sign out to the customer top-right profile menu, with outside-click and Escape-key dismissal.
- Kept employee/admin sidebar navigation and sign-out behaviour unchanged.
- Bumped website and customer portal asset versions to avoid stale browser cache.

## Files changed

- `portal/portal.js`
- `portal/portal.css`
- `portal/customer.html`
- `assets/css/style.css`
- 25 public HTML pages containing the partner marquee
- `tests/partner-logo-profile-menu.test.js`
- `package.json` (adds the new regression test to `npm test`)

## Validation

- `node --check portal/portal.js` passed.
- `node --check node-api.js` passed.
- `node tests/partner-logo-profile-menu.test.js` passed for all 25 pages.
- Existing unit/static tests through `document-upload-multipart.test.js` passed.
- Full `npm test` stopped at `application-linked-actions.integration.test.js` because this clean source bundle has no installed `mysql2/promise` dependency (`node_modules` is excluded). Install dependencies with `npm ci` before running the full integration suite.

## Terminal error note

The supplied screenshot shows the website's partner section, not the terminal output. The specific navigation error cannot be traced from this screenshot alone. Capture the complete terminal error including the stack-trace line and file/line reference to identify the source accurately.

## Deployment

Deploy the changed files with their original relative paths. Preserve the existing `.env`, `api/private-config.php`, `private-storage`, and server-specific secrets; these are intentionally excluded from the ZIP. Hard-refresh the browser after deployment.
