# Customer portal notification and wording update

## Notification behaviour

- Opening the notification panel no longer marks all notifications as read.
- The API returns unread notifications only.
- Clicking one notification marks only that notification as read, removes it from the unread list, and updates the unread badge from the remaining unread count.
- Application notifications open the related application overview.
- Support-request notifications open the exact request conversation, including requests that are not linked to an application.
- The notification API scopes single-item read updates to the signed-in account and account type.

## Database update

Run `database/migration-customer-notification-targets.sql` once against the existing database after taking a backup. It adds `notifications.query_id`, its index and foreign key, then backfills older support notifications where the support reference is present in the notification detail.

For new installations, `database/schema-fresh-install.sql` now creates the `query_id` column and relationship. Do not run the destructive fresh-install script against production data.

## Customer wording and page review

Reviewed Home, Applications, Application Overview, Documents, Support, New Support Request, Request Conversation and Profile. Replaced repetitive or awkward application-document descriptions, simplified empty states, made document sections easier to scan, aligned application-specific support categories with the main support form, and simplified request-conversation labels. Existing page workflows and API actions remain in place.

## Validation

The complete `npm test` suite passed in the supplied project environment, including portal UX regression checks, document upload tests, application-linked support integration, Sobhi portal integration, application-status integration and support handoff integration. JavaScript syntax checks passed for `portal/portal.js` and `node-api.js`.

Live GoDaddy database and browser testing are still required after applying the migration and deploying the files.
