# Resignation/offboarding QA summary

| Area | Result |
|---|---|
| Employee resignation UI | Implemented; source checks pass |
| Default 60-day notice | Implemented and validated server-side |
| Manager approval / date change | Implemented; live DB flow not exercised |
| Post-approval cancellation request | Implemented; manager approval/rejection included |
| Automatic transfer of unfinished applications | Implemented in transactional scheduled job |
| Application assignment history | Implemented; new history table and detail-page timeline |
| Manager manual redistribution | Implemented for direct reports; admin can select any active employee |
| Login deactivation | Implemented for the day after the confirmed last working day |
| Credential cleanup | Password replaced and login email/phone anonymised 24 hours after the last working day ends; employee and audit records retained |
| Direct reports of exiting manager | Reporting line moves to the exiting manager's manager |
| Live database integration | Not run in this environment; migration must be applied before use |

## Checks run

Passed: syntax checks for `node-api.js`, `portal/portal.js`, `server.js`; resignation/offboarding source test; employee team/leave, employee HR pages, organisation chart, employee profile, employee application search, partner navigation, and customer portal UX tests.

The complete `npm test` command stopped at `tests/application-document-staff-access.test.js` because `mysql2/promise` is not installed in this build environment. Database-backed tests and actual notification delivery therefore remain unverified here.
