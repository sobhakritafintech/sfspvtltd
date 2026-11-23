# Sobhi conversation context and greeting fix

## Issues corrected

1. **Stale EMI context no longer overrides a new topic.** Previously, any recent EMI exchange in the last few chat messages could cause a new question such as “eligible documents for personal loan” to be answered with the old EMI calculation. EMI context is now continued only when Sobhi's most recent response explicitly offered an EMI comparison and the customer's next message is a plausible comparison follow-up. A new document/KYC query takes priority.
2. **Signed-in customer greeting uses the customer's first name.** The authenticated customer record's `full_name` is passed to the answer service. A greeting in the customer portal now starts with “Hello [First name]!” Public/anonymous visitors continue to receive a neutral greeting because their name is not known unless they choose to share it.
3. **No customer name is inferred from an application reference, email address, or other data.** The name comes only from the authenticated profile returned by the server.

## Files changed

- `sobhi-customer.js`
- `node-api.js`
- `tests/sobhi-customer.test.js`

## Validation

Passed:
- `node --check sobhi-customer.js`
- `node --check node-api.js`
- `node tests/special-days.test.js`
- `node tests/account-architecture.test.js`
- `node tests/sobhi-customer.test.js`

The portal and database integration suites could not run in this environment because `mysql2/promise` is not installed in the working environment. Live database and Gemini checks remain deployment-time checks.
