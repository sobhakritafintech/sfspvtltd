SOBHAKRITA AUTHENTICATION / NOTIFICATIONS PATCH

This is a PATCH archive, not a full project. It contains only files that differ from the supplied sfspvtltd (9).zip baseline, plus newly added files. Extract into the existing project root and allow paths to merge/overwrite. Do not upload this ZIP as the website root.

Deployment
1. Back up the application files and production database.
2. Extract this archive into the existing application root, preserving folders.
3. Review config.js and set the security values as required. Keep OTP_HMAC_SECRET, SMTP_PASSWORD, and WhatsApp credentials in server-side environment variables only.
4. Apply database/migration-auth-notifications.sql if its base tables are not already present. Then apply database/migration-auth-security-v2.sql. If the base migration has already been applied, apply only migration-auth-security-v2.sql.
5. Restart the Node.js application and test email recovery, WhatsApp recovery, resend invalidation, 24-hour WhatsApp send quota, login lockout, admin unlock, and admin reset-link flow.

Database compatibility
- The v2 migration uses information_schema checks and prepared statements for conditional column additions, compatible with MySQL 8.x / MariaDB.
- Run migrations in phpMyAdmin or a MySQL client with a database selected.
- Do not run the base migration repeatedly as a substitute for checking schema state.

WhatsApp
- Configure the approved Meta Authentication template and server-side variables documented in NOTIFICATIONS-AND-PASSWORD-RECOVERY.md.
- WhatsApp requires user opt-in and Meta/provider charges may apply. SMS delivery is disabled by this patch.

Contents
- .env.example
- 404.html
- AUTH-SECURITY-IMPLEMENTATION-UPDATE.md
- NOTIFICATIONS-AND-PASSWORD-RECOVERY.md
- README.md
- about.html
- agriculture-loan.html
- apply.html
- assets/css/style.css
- assets/js/auth.js
- book-a-call.html
- business-loan.html
- car-loan.html
- careers.html
- config.js
- contact.html
- database/migration-auth-notifications.sql
- database/migration-auth-security-v2.sql
- database/schema-fresh-install.sql
- disclaimer.html
- education-loan.html
- emi-calculator.html
- enquiry.html
- fees.html
- home-loan.html
- index.html
- industrial-loan.html
- insurance-application.html
- insurance-enquiry.html
- insurance-services.html
- integrations/google-apps-script.gs
- loans.html
- login.html
- mortgage-loan.html
- node-api.js
- package.json
- personal-loan.html
- portal/admin.html
- portal/customer.html
- portal/employee.html
- portal/login.html
- portal/portal.js
- portal/setup-admin.html
- privacy-policy.html
- server.js
- services/notification-service.js
- src/pages/login.html
- src/partials/head.html
- terms-conditions.html
- tests/auth-notification-system.test.js
- tests/portal-reciprocal-documents-payslips.test.js
- thank-you.html
