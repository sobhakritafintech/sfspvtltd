# UI/UX issue fixes based on issues.zip

## Implemented
- Reworked request summary and saved-detail layouts into responsive two-column detail grids with consistent labels, spacing, borders and reference-number emphasis.
- Updated employee dashboard welcome, metric and follow-up layout to prevent collapsed grids at common viewport sizes.
- Moved employee Search leads from the primary navigation into the Leads page actions while retaining the dedicated search view.
- Removed redundant application-reference hyperlink where a View details action is already present.
- Removed the subject hyperlink/button from enquiry rows; Open conversation remains the clear action.
- Changed employee lender processing to read-only details. Only administrators see lender assignment controls; the API now rejects set-lender requests from non-admin staff.
- Updated organisation chart avatars to show initials immediately and replace them with a photo only after a successful image load; broken image elements are removed.
- Removed unnecessary People connected tag, green status-dot decoration, and card hover movement.
- KYC reference details now support Aadhaar and PAN, validate formats, display saved details in read mode, mask Aadhaar, and provide an edit action.
- Employee bank details now display saved values in read mode with masked account number and an edit action; an Add Bank Details action appears when no account is saved.
- Added consistent responsive styling and cache-busting version updates for employee and customer portal entry points.

## Security and data handling
- Aadhaar and bank details continue to use the existing encrypted account_reference_details storage.
- No Aadhaar OTP, UIDAI authentication, bank-account verification, or payment integration was added.
- Only the account owner can access their own reference details through the existing role/account-scoped API.

## Validation
- `node --check portal/portal.js` passed.
- `node --check node-api.js` passed.
- `npm test` passed all 17 configured test suites.
