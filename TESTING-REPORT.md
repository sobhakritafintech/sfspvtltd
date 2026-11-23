# Sobhi customer-chat update – automated test report

Date: 20 November 2026

## Result

All project test suites passed in the local test environment.

- `tests/special-days.test.js` – passed
- `tests/account-architecture.test.js` – passed
- `tests/sobhi-customer.test.js` – passed
- `tests/sobhi-portal-integration.test.js` – passed
- `tests/sobhi-application-status.integration.test.js` – passed
- `tests/sobhi-support.integration.test.js` – passed

## Sobhi scenarios covered

- FAQ retrieval and safe fallback; greetings and thanks
- EMI calculation for ₹25 lakh / 60 months / 10.3%
- Indian comma-formatted amounts, lakh expressions and zero-interest calculations
- Missing inputs, out-of-range rate, flat-rate clarification
- Reuse of customer-provided values across messages and alternate-tenure comparison
- Protection against using values from Sobhi's own examples as customer inputs
- Application reference recognition, explicit confirmation and customer ownership scoping
- Support handoff when the customer replies `yes` to Sobhi's prior support offer
- Persistence of the support query and issue context under the authenticated customer
- Return of a support reference only after successful query creation

## Validation limitations

The integration tests use a mocked MySQL connection. They verify SQL paths and customer scoping at the application layer, but they do not connect to the live GoDaddy database, send real notifications, invoke Gemini, or query partner-lender systems. A production smoke test with a test customer account is still required after deployment.
