# Real Application Submission and Internal Lender Tracking

## Behaviour changes

- Customer portal submissions now create a real application record. The action and confirmation use **Submit application**, not **Send enquiry**.
- Public website enquiry forms are unchanged and remain the enquiry path for visitors who are not signed in.
- Employee and administrator portals now expose **Submit application** from the Applications page.
- Staff submissions require selecting an existing active customer. Employee-created applications are assigned to the submitting employee; administrator-created applications can be assigned through the existing assignment workflow.
- Staff can select a processing lender from the lender list on an application's detail page.
- Administrators can add approved lender names to the list from the same internal panel. Only add lenders that are actual approved Sobhakrita partners.
- Lender assignment changes are recorded in `application_history` as `lender_changed`, with old/new lender names, actor, timestamp and optional note. These records use `visibility='internal'`.
- The lender panel and lender identifiers are returned only to employee/admin sessions. Customer application responses omit `lender_id`, and customer history queries continue to return only customer-visible events.

## Database migration

For an existing database, take a backup and run this once:

`database/migration-real-applications-and-lenders.sql`

The migration creates the `lenders` table and adds `applications.lender_id` with a foreign key. It intentionally does not seed lender names because the approved partner roster must come from Sobhakrita; an administrator can add approved names in the portal after deployment.

For a fresh installation, use the updated `database/schema-fresh-install.sql`.

## Deployment

1. Back up the production database.
2. Apply the migration once to the existing database.
3. Deploy the updated project files, preserving the production `.env`, private configuration and `private-storage` contents.
4. Restart the Node application and hard-refresh customer, employee and admin portals.

## Validation

- `node --check portal/portal.js` passed.
- `node --check node-api.js` passed.
- `npm test` passed all nine test suites.

The test suite validates the API/UI contracts and existing integration tests. It does not constitute a live GoDaddy database or browser acceptance test.
