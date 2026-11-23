# My Time leave policy and holiday calendar update

## Database migration (required once)

1. Open MySQL Workbench and connect to the database used by this portal.
2. Open `database/migration-leave-policy-holiday-calendar.sql`.
3. Execute the full script once. It creates only `leave_policies` and `holidays` configuration tables and seeds the existing default quotas plus the existing 2026 holiday defaults. It does not delete or modify employee records, leave requests, passwords, or sessions.
4. Restart the local Node.js server.

## What changed

- The Cancel request button uses a stable inline-flex layout to avoid stretching/distortion in the table.
- Apply for leave opens in a modal popup; it can be closed with Cancel/× or by clicking the shaded backdrop.
- Calendar legend uses distinct light colors: configured holidays (light green), Sundays and second Saturdays (light orange), and pending/approved employee leave dates (light violet).
- Admins can configure annual quotas for Casual Leave, Sick Leave, Earned Leave, and Unpaid Leave, and add/remove dated holidays. Use the calendar Year selector to view/configure the selected year.
- Annual paid leave entitlements are prorated by the exact remaining calendar days in the employee's joining year. New requests are rejected if they exceed the available entitlement. Unpaid leave remains uncapped.

## Safe application

Merge the updated files into the existing project; do not replace your `.env` or `private-storage` folder with anything from an archive. The project ZIP intentionally excludes both.
