# Sobhi customer-portal chat fix

## Root cause

The public website widget sends questions to `/api/chat/ask`, which runs the Gemini answer pipeline with website context. The logged-in portal sent questions to `/api/portal?action=chat-message`, but that handler only inserted the customer message into `chat_messages` and returned `{ok:true}`. It never generated or persisted a Sobhi reply.

A separate reliability issue was the Node authentication session store: `sfs.sid` tokens were mapped to user data in a process-local JavaScript `Map`. A restart or multiple Node workers could lose that mapping and cause `/api/me` to return “Please sign in to continue.”

## Changes

- Added `sobhi-customer.js`, which retrieves relevant entries from the existing `data/chat-faqs.txt` knowledge base and generates a concise answer using the configured Gemini model.
- Connected the customer portal `chat-message` handler to the answer service. Customer messages and Sobhi replies are persisted in the existing `chat_messages` table.
- Preserved server-side customer ownership checks: a chat session must belong to the authenticated customer and remain open. Customer identity is taken from the authenticated session, never from the request body.
- Added a grounded FAQ fallback if Gemini is not configured, times out, or returns an error. If no relevant FAQ is found, Sobhi says it cannot confirm the answer instead of inventing facts.
- Replaced process-local login sessions with hashed, MySQL-backed session tokens in `auth_sessions`. Only the hash is stored; the browser cookie remains HttpOnly and SameSite=Lax. Sessions slide to an eight-hour expiry and are removed on logout.
- Added `database/migration-auth-sessions.sql` for existing databases and updated the fresh-install schema.

## Deployment

For an existing production database, back it up and import `database/migration-auth-sessions.sql` before uploading/restarting the Node application. Do not import `schema-fresh-install.sql` into a database containing live data; that script is destructive to application tables. After deployment, customers must sign in again because the old process-memory sessions are not transferable.

Ensure `GEMINI_API_KEY` is set in the Node application environment. If it is absent or Gemini is unavailable, the portal still returns a matching FAQ answer when one exists.

## Validation performed

- `node --check node-api.js` — passed.
- `node --check sobhi-customer.js` — passed.
- `node --check tests/account-architecture.test.js` — passed.
- `node tests/special-days.test.js` — passed.
- `node tests/account-architecture.test.js` — passed.
- `node tests/sobhi-customer.test.js` — passed. The tests cover company establishment/profile retrieval, sensitive credential-sharing guidance, unrelated-question rejection, and FAQ fallback answer generation.
- `node tests/sobhi-portal-integration.test.js` — passed using a mocked MySQL pool. It verifies authenticated customer scoping, customer-message persistence, and Sobhi-reply persistence/response.
- `npm test` — passed.

## Not validated against production

No live GoDaddy database or production Gemini request was made from this local test run. Before considering deployment complete, run the migration on the target database, deploy the code, then test customer login, `/api/me`, chat session creation, a question such as “When was Sobhakrita established?”, refresh/reopen chat history, logout, and login again. Confirm the response is written to `chat_messages` as `sender_type='sobhi'`.

## Follow-up fix: conversational greetings (20-Nov-2026)

The customer-portal answer service previously sent every message through FAQ retrieval first. Short conversational messages such as `hello` contain no FAQ keywords, so they incorrectly received the no-context fallback. The customer service now handles greetings, common acknowledgements and farewells with concise deterministic replies before FAQ retrieval. This does not change the public `index.html` chatbot or relax the FAQ grounding rules for substantive questions.

Validation: `node --check sobhi-customer.js` and `npm test` pass, including new assertions for `hello` and `thank you`, and the existing authenticated portal integration test.


## Follow-up fix: authenticated application-status lookup

The customer portal now handles application-status conversations as a verified, multi-turn flow instead of treating a reference number as an FAQ question:

1. When a customer asks for application status, Sobhi asks for the reference number and explains that confirmation is required.
2. When the customer supplies an `SFSL...` or `SFSI...` reference, Sobhi asks the customer to explicitly confirm retrieval.
3. Only after a clear affirmative confirmation does the server query `applications`, using both `reference_number` and the authenticated session's `customer_id`.
4. If the reference is not linked to that signed-in customer, Sobhi returns a privacy-safe not-found response and does not disclose whether the reference exists for another customer.
5. The result is persisted in the existing `chat_messages` table. No additional database table or migration is required for this feature.

The public `/api/chat/ask` endpoint and public chatbot flow were not changed.

### Additional validation

- `node --check sobhi-customer.js` — passed.
- `node --check node-api.js` — passed.
- `node tests/sobhi-application-status.integration.test.js` — passed using a mocked MySQL pool. It verifies the reference/confirmation sequence, that no application query occurs before confirmation, that lookup is scoped to the authenticated customer ID, and that a reference not owned by that customer is not disclosed.
- `npm test` — passed with the new application-status integration test included.

The tests use a mocked database; they do not establish that a specific reference exists in the live GoDaddy database.

## Additional customer-chat capabilities (20 Nov 2026)

The customer-portal Sobhi service now includes deterministic EMI estimates and a real support-query handoff in addition to account-scoped application status checks. EMI estimates support Indian rupee/lakh/crore expressions, month/year tenures, annual interest percentages, missing-input prompts, range validation, zero-interest calculations and explicit clarification for flat-rate interest. Recent customer-provided values can be reused for follow-up comparisons; Sobhi's own example values are excluded.

When a customer confirms a recent offer to contact support, the chat service creates a record in the existing `queries` and `query_messages` tables for the authenticated customer, returns the generated `SFSQ...` reference only after persistence succeeds, and sends an in-app notification through the existing notification helper. A standalone support request can also create a ticket. If ticket creation is unavailable, Sobhi clearly says it could not submit the request.

See `SOBHI-CUSTOMER-CHAT-EDGE-CASES.md` for the supported customer-query matrix and safety boundaries.
