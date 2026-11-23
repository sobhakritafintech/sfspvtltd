# Portal UI/UX and QA update

## Changes
- Hardened KYC save interaction: trim PAN/Aadhaar names, normalize PAN/Aadhaar identifiers, disable duplicate submission while saving, preserve the form on errors, and show a success confirmation after the API confirms persistence.
- Replaced the employee Leads-page Search button with a full-width search section that opens the dedicated lead search view. Kept the existing list filters separate from full identifier search.
- Added responsive employee dashboard layout styles for the welcome panel, metric cards, follow-up cards, and mobile breakpoints.
- Reduced the customer portal's bottom Back control to a compact button style.
- Replaced the generic server-generated 404 response with the branded 404 page, using the supplied Activ Paisa screenshot as visual direction. The response remains HTTP 404.
- Updated portal asset cache versions so the new shared JavaScript and CSS are picked up by customer, employee, and admin portals.

## Validation performed
- `node --check portal/portal.js`
- `node --check server.js`
- Full `npm test` suite passed (all configured Node.js regression and integration tests).
- Targeted account-reference/KYC, customer portal UX, employee search, and employee performance dashboard tests passed.
- Started the Node server and requested a non-existent URL; it returned HTTP 404 and served the branded page content.

## Environment limitation
Authenticated, database-backed browser flows (including a real employee KYC save and all portal pages at desktop/mobile breakpoints) could not be fully exercised in this isolated environment because no authenticated test account/database session was available. The KYC persistence API path and existing account-reference tests were reviewed, but a live PAN-name round-trip should still be confirmed in the deployed environment.
