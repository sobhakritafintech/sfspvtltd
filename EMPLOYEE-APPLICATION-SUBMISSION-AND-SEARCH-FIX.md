# Employee application submission and search fixes

This update addresses the employee portal application workflow and related UI issues.

## Changes

- Staff-submitted applications now resolve an existing customer by mobile/email or create a customer record with a cryptographically random, undisclosed password when no matching record exists. This ensures `applications.customer_id` is populated. If the submitted phone/email identify conflicting customer records, the API returns a clear validation error rather than silently linking the wrong customer.
- API validation messages are shown in the application form and the page scrolls to the message.
- The Applications table remains visible when empty; the top-level Submit application action is the only action shown, and an empty active filter reads `No active applications.`
- The employee/admin dashboard replaces weekly assigned/processed charts with status and submission-date filters.
- Staff navigation includes Search applications. Staff search customer name/mobile/email, confirm customer details, and see the customer's application list. Search-page helper text uses a dedicated sentence-case style instead of the global uppercase `portal-muted` style. Selecting an application number opens a scrollable modal with applicant details, submitted application information, document records, and activity history; it no longer navigates away to the application overview page.
- Employee viewing of an unassigned application from customer search is read-only; assigned applications remain actionable.
- Employee Profile is available only from the profile menu. The Sign out option has readable styling in that menu.
- The application consent checkbox and text/policy links use a single wrapping text block for consistent alignment.

## Local verification

The following static/regression tests passed in the build environment:

- account architecture
- Sobhi customer chat
- customer portal UX
- employee team/leave/notifications/lender workflow
- employee organisation chart
- employee profile and status dashboard
- employee customer search/application submission (including modal detail view and sentence-case helper copy)
- employee HR pages
- application enquiry workflow
- partner logos/profile menu
- multipart document upload

The complete `npm test` suite still needs to be run locally after dependencies are installed (`npm ci`); this environment did not have the `mysql2` package installed for database integration tests. No live MySQL database was available here, so verify application submission and search against the local database after replacing the files.

## Customer account note

When staff submit an application for a new customer, the portal creates a customer row because the applications table requires a non-null `customer_id`. The generated password is random, never displayed or emailed, and is not intended as customer login credentials. A separate account onboarding/recovery flow would be needed before that customer can sign in.
