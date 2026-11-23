# Sobhi conversation design update

This update applies a consistent, restrained response style to both the public website chatbot and the signed-in customer-portal chatbot.

## Response behaviour
- Simple greetings and direct factual answers remain conversational and brief.
- Document requirements use compact, grouped checklists when the approved FAQ context supports the categories.
- EMI calculations put the estimated monthly EMI first, followed by a compact amount/tenure/interest/total repayment breakdown and an estimate disclaimer.
- Application tracking uses a concise status summary and retains the existing customer-ownership and confirmation safeguards.
- Multi-step application journeys use numbered steps; comparisons use short labelled sections.
- The model is instructed not to force headings, emojis, disclaimers, or follow-up questions into every reply.

## Display behaviour
- Public website chat: safely renders bold emphasis, headings, bullets, numbered steps and existing links.
- Customer portal chat: safely renders bold emphasis, headings, bullets and numbered steps for Sobhi messages. Customer messages remain escaped as plain text.
- User/model content is escaped before HTML rendering; only the formatter's own strong tags and line breaks are emitted as markup.

## Files updated
- `server.js` — public chatbot response-style instructions.
- `sobhi-customer.js` — signed-in customer chatbot response-style instructions.
- `assets/js/sobhi-chat.js` — public chat rich-text rendering.
- `portal/portal.js` — customer portal rich-text rendering.

## Validation
- `node --check` passed for all four modified JavaScript files.
- `tests/special-days.test.js`, `tests/account-architecture.test.js`, and `tests/sobhi-customer.test.js` passed.
- Full `npm test` could not complete in this environment because the bundled `node_modules/mysql2` directory is incomplete (`mysql2/promise` is missing). This is an environment/dependency limitation, not a passing integration-test claim.
- Live Gemini and GoDaddy database behaviour has not been tested from this environment.
