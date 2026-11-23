# Sobhi customer chat – behaviour and edge-case coverage

## Implemented in this update

### 1. Loan EMI estimates
- Calculates an indicative reducing-balance EMI locally; it does not depend on Gemini or FAQ retrieval.
- Understands common Indian amount expressions such as `25 lakh`, `25 lakhs`, `25 laks`, `25L`, `₹25,00,000`, and `2500000` when clearly identified as the loan amount.
- Understands tenure in months or years and annual rates expressed with `%`, `percent`, `per annum`, or `p.a.`.
- Carries forward only values supplied by the customer in recent chat messages. Values in Sobhi's own examples are deliberately excluded.
- Requests the missing amount, annual rate, or tenure instead of guessing.
- Handles 0% interest without division errors; rejects implausible amounts, rates above 60%, and tenures outside 1–360 months.
- Does not silently treat a flat-rate quote as a reducing-balance quote. It asks for clarification.
- Shows approximate EMI, total repayment and total interest, and explains that lender fees, insurance, taxes, rate changes and lender-specific schedules can change the actual amount.

### 2. Application status
- Recognises application/loan/insurance status and tracking requests.
- Asks for a reference when one is not provided.
- Recognises `SFSL...` and `SFSI...` references, including a reference sent in a separate message.
- Requires a clear confirmation before looking up customer-specific status.
- Queries by both reference number and the authenticated customer ID. A reference belonging to another customer is not disclosed.
- A standalone reference is recognised but does not reveal any information until the customer confirms a status lookup.
- Reports only the status stored in the portal database; it does not claim to see a lender's live system.

### 3. Human support handoff
- Recognises direct requests such as “connect me to support”, “talk to a person”, “raise a complaint”, and “I need a callback”.
- Recognises short replies such as `yes`, `sure`, `please do`, and `go ahead` only when Sobhi recently offered a support handoff.
- Recognises `no`, `not now`, and `cancel` as declining the offered handoff.
- Creates a real support query in the existing `queries` and `query_messages` tables, scoped to the signed-in customer.
- Includes the recent customer conversation as the issue description and returns the generated `SFSQ...` support reference only after the database insert succeeds.
- Links the support query to an application only when that application reference belongs to the signed-in customer.
- If support-ticket creation is unavailable or fails, Sobhi does not claim that a ticket was raised.

### 4. General conversation and knowledge answers
- Keeps natural greeting, thanks and goodbye responses.
- Continues to retrieve answers from `data/chat-faqs.txt` for supported company, product, document, eligibility, repayment and sanction-letter questions.
- Uses Gemini only when a relevant FAQ context exists; otherwise it uses a safe fallback and offers human support.
- The public website chatbot flow is not modified by this customer-portal update.

## Customer questions Sobhi should be able to handle

| Area | Example questions | Expected behaviour |
|---|---|---|
| Company | What is Sobhakrita? Are you a bank? Which lenders do you work with? | Answer from approved FAQ content; explain facilitator vs lender clearly. |
| Loan products | Do you offer personal/home/car/business/agriculture loans? | Explain product categories and avoid promising availability. |
| Eligibility | What salary is required? Can self-employed people apply? What CIBIL score is needed? | Give FAQ-grounded general guidance; lender makes final assessment. |
| EMI | EMI for ₹25 lakh, 60 months, 10.3%; what if tenure is 5 years? | Calculate only when all required values are known; ask for missing inputs. |
| Compare EMI | What happens if I choose 48 instead of 60 months? | Customer can provide the alternate tenure/rate and Sobhi can calculate that scenario. |
| Interest | Flat vs reducing rate? Fixed vs floating? What is APR? | Explain using FAQ; do not equate flat and reducing rates. |
| Application | How do I apply? Can I apply online? | Explain the approved application journey from FAQ. |
| Application status | Track my loan; status of SFSL... | Ask for reference and confirmation; perform account-scoped DB lookup. |
| Documents | Which documents are needed? How do I upload? | Use FAQ and portal document-request information; never ask customers to post sensitive documents in chat. |
| Sanction letter | What does ROI, APR, processing fee, foreclosure mean? | Explain terms; invite a redacted excerpt, not full personal identifiers. |
| Repayment | When does EMI start? What if I miss an EMI? | Explain general information; lender agreement controls actual terms. |
| Support | Talk to an agent; please call me; yes (after support offer) | Create a support query and return its reference. |
| Complaints | I was charged extra; I received a suspicious call; agent misbehaved | Raise a support query; do not make unsupported promises about resolution or refunds. |
| Privacy | Should I share OTP/PIN/password? | Warn never to share OTP, UPI PIN, card PIN or banking password. |
| Out of scope | Weather, sports, unrelated trivia | State that it is a Sobhakrita assistant and redirect to supported help. |

## Important production boundaries

- EMI is an estimate, not a lender quotation or approval.
- The chatbot must never ask for OTPs, UPI PINs, card PINs, passwords or full card credentials.
- Application details must always be scoped to the authenticated customer in SQL, not just hidden in the UI.
- A support reference is shown only after the support query is actually persisted.
- Live lender status, sanction, disbursement timing, final rates and fees require lender/operations confirmation.
- If a question requires data not present in the portal or approved FAQ, Sobhi should say so and offer a support request rather than inventing an answer.

## Automated validation

The project test command includes deterministic EMI tests, missing/invalid input cases, flat-rate clarification, multi-message context handling, application ownership checks and support-query creation. Integration tests use a mocked MySQL connection; they do not verify the live GoDaddy database or an external lender system.
