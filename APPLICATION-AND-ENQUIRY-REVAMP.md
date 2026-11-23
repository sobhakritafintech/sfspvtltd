# Public enquiry and authenticated application workflow

## What changed

### Public website

- The public loan form is now `enquiry.html` and submits as `enquiry`, not as an application.
- It collects loan type, approximate amount, name, mobile, optional email, city/district, employment/work type, an optional note and contact consent.
- It does not request PAN, Aadhaar, date of birth, detailed financial information or credit-bureau consent.
- Public insurance enquiries now use `insurance-enquiry.html` and the `insuranceEnquiry` submission type.
- The old `apply.html` and `insurance-application.html` URLs redirect to the new enquiry URLs to preserve bookmarks and old links.
- Public enquiries are saved to `website_submissions` as `loan_enquiry` or `insurance_enquiry` and use the configured enquiry email workflow.
- The old flat public application submission endpoint is disabled with HTTP 410. Formal applications must use an authenticated portal.

### Customer, employee and admin portals

- The loan application form is a four-section application: loan selection and applicant/KYC, address, loan-specific and financial details, and declaration/submission.
- Loan types supported: Personal, Business, Home, Loan Against Property, Vehicle, Gold, Education, Agriculture and Industrial/MSME.
- Step 3 renders only the fields for the selected loan type. Switching loan type replaces those fields. Conditional country, co-applicant and permanent-address fields are hidden and have `required` removed when inactive.
- The form does not ask for loan tenure.
- The request sent to the API is grouped as `loanType`, `loanAmount`, `applicant` and `loanDetails`.
- Customers submit for their own account. Employees and administrators select a customer. Employees are assigned as the application's owner; administrators can use the existing assignment workflow.
- Employee/admin forms have an optional internal processing-lender selector. Customers never see that selector.
- Initial lender selection and later lender changes are written to application history with `visibility='internal'`; staff can see the history in the right-side lender panel. Customer history queries exclude internal events.

## KYC protection

The full applicant object and loan-specific details are encrypted with AES-256-GCM before they are stored in `applications.encrypted_payload`. The ordinary `payload_json` contains only a masked KYC summary and non-sensitive application metadata. The application detail API decrypts the data only after the existing application ownership/role access check. The encrypted blob is not returned to the browser.

**Configure `APPLICATION_PII_ENCRYPTION_KEY` before accepting formal applications.** Generate a 32-byte key encoded as 64 hexadecimal characters, for example:

```bash
openssl rand -hex 32
```

Add the generated value to the Node application's environment (or the server-side `.env` file):

```env
APPLICATION_PII_ENCRYPTION_KEY=your_64_character_hex_value
```

Keep the key private, back it up separately from the database, and do not rotate or lose it without a planned data re-encryption process. Existing applications without an encrypted payload remain readable as before. New full loan applications return a clear configuration error until a valid key is set.

## Database migration

For an existing database, back it up and run once:

```sql
ALTER TABLE applications
  ADD COLUMN encrypted_payload MEDIUMTEXT NULL
  COMMENT 'AES-256-GCM encrypted applicant KYC and address details'
  AFTER payload_json;
```

This is also provided as `database/migration-application-pii-encryption.sql`.

The lender assignment feature still requires the earlier `database/migration-real-applications-and-lenders.sql` if it has not already been applied. Do not rerun the earlier manual lender `ALTER TABLE` if the `lender_id` column and `lenders` table already exist.

## Deployment

1. Back up the production database and preserve `.env`, private configuration and `private-storage`.
2. Apply the encrypted-payload migration above. Apply the lender migration only if it has not already been applied.
3. Configure `APPLICATION_PII_ENCRYPTION_KEY` in the production Node environment.
4. Deploy the updated source files and restart the Node application.
5. Hard-refresh the browser. Public loan enquiry now uses `/enquiry.html`; insurance enquiry uses `/insurance-enquiry.html`.
6. Add only Sobhakrita's approved lender names from the admin lender controls. No lender names have been invented or pre-populated.

## Main files changed

- `enquiry.html`, `src/pages/enquiry.html`, `apply.html`
- `insurance-enquiry.html`, `src/pages/insurance-enquiry.html`, `insurance-application.html`
- `config.js`, `server.js`, `assets/js/main.js`, `assets/js/sobhi-chat.js`, `data/chat-faqs.txt`
- `portal/portal.js`, `portal/portal.css`, `portal/customer.html`, `portal/employee.html`, `portal/admin.html`
- `node-api.js`, `.env.example`
- `database/schema-fresh-install.sql`, `database/schema.sql`, `database/migration-application-pii-encryption.sql`
- `tests/application-enquiry-workflow.test.js`, `tests/customer-portal-ux.test.js`, `tests/test-submissions.py`, `package.json`

## Validation

- `node --check` passed for `portal/portal.js`, `node-api.js`, `server.js`, `config.js`, `assets/js/main.js` and `assets/js/sobhi-chat.js`.
- `npm test`: all 10 test suites passed, including the existing integration test suites.
- `python tests/test-submissions.py`: all static submission checks passed.
- This validates source and integration test coverage; it does not claim a live GoDaddy database or browser deployment test.
