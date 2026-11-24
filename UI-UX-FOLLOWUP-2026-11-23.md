# UI/UX follow-up — 23 November 2026

- Bank details now use the same form fields in view mode; saved values are read-only, Save/Cancel are hidden, and Edit enables the fields and actions. No duplicate details table is rendered.
- Loan and insurance enquiry pages use compact four-card SVG journey illustrations and a responsive form/information layout.
- Home page enquiry CTAs offer Loan and Insurance choices on hover, click, touch, and keyboard. The insurance-services CTA now opens insurance enquiry.
- Payslip employee metadata has consistent inner padding; payslip preview includes a top-right close control. Portal dialogs support Escape.
- CSS cache-busting versions were incremented so browsers load the latest styles.
- Added `tests/uiux-followup-refinements.test.js` to the npm test suite.

Validation: `node --check portal/portal.js`, `node --check assets/js/main.js`, and `npm test` passed in the local project workspace. No live production database or authenticated browser session was used.
