# Google-only customer authentication and email-only recovery deployment

## Included behaviour
- Google Identity Services sign-in and passwordless sign-up are available only on the Customer account experience. Employees and administrators continue to use password sign-in.
- Google sign-up verifies the ID token on the server and creates a customer account using the verified Google name and email. The customer is signed in immediately; no mobile number or local password is required. Google does not provide a mobile number through the standard profile, so the phone field remains NULL until the customer adds it later.
- If the verified email already belongs to a customer, no duplicate account is created; the customer is directed to Google sign-in. Google sign-in matches the verified email to an existing active customer and links the stable Google `sub` identifier.
- Google token signature, issuer, audience, expiry, issue time and verified email are validated server-side. Same-origin checks and unique database constraints protect registration.
- Password recovery and portal notification delivery are email-only. SMS/WhatsApp automated delivery code and UI options have been retired. Existing WhatsApp contact links elsewhere on the public site remain contact options only.
- `/privacy-policy` and `/terms-and-conditions` serve the legal pages.

## Google Cloud Console
Authorised JavaScript origins:
- `http://localhost:3000`
- `https://www.sobhakrita.com`

Application homepage: `https://www.sobhakrita.com`
Privacy policy: `https://www.sobhakrita.com/privacy-policy`
Terms: `https://www.sobhakrita.com/terms-and-conditions`

The client ID is public. Do not create or deploy a client secret for this Google Identity Services ID-token flow.

## Environment variables / secrets
Add to local `.env` and GoDaddy production environment:
```dotenv
GOOGLE_CLIENT_ID=1098334157600-mj14ts4c4tt4at4s19bnr1se8tlkne3h.apps.googleusercontent.com
PUBLIC_BASE_URL=https://www.sobhakrita.com
OTP_HMAC_SECRET=<generate-a-random-64-character-hex-secret>
SMTP_PASSWORD=<GoDaddy-mailbox-password>
```
Keep existing DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD and APPLICATION_PII_ENCRYPTION_KEY values. Do not rotate existing production encryption/HMAC keys during deployment. No GOOGLE_CLIENT_SECRET, Firebase key, SMS secret, or WhatsApp token is required.

Generate OTP_HMAC_SECRET once with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## Database
For an existing database, apply these migrations in order if not already applied:
1. `database/migration-auth-notifications.sql` — creates email recovery and notification tables.
2. `database/migration-auth-security-v2.sql` — adds OTP delivery tracking and persistent login lockouts.
3. `database/migration-google-signin-email-only.sql` — adds `google_sub` and `email_verified_at` and retires automated SMS/WhatsApp delivery.
4. `database/migration-google-passwordless-signup.sql` — allows Google-created customer accounts to have a NULL phone and password hash.

The fresh-install schema already includes the required columns and nullable fields. Back up production before applying migrations.

## Deployment steps
1. Back up the production database.
2. Apply any outstanding migrations in the order above. Do not rerun the passwordless ALTER migration after it has already been applied.
3. Set environment variables in GoDaddy's Node.js application settings. Do not upload `.env` to the public web root. Locally, copy `.env.example` to `.env` and set local database/SMTP values.
4. Upload the modified files in this patch, preserving paths, then restart the Node.js app.
5. Add the two authorised JavaScript origins in Google Cloud Console.
6. Verify both legal URLs return HTTP 200.
7. Test existing customer Google sign-in, new customer Google sign-up, duplicate-email handling, inactive customer, locked customer, employee tab (no Google option), email OTP resend/expiry, and email notifications.

Production must use HTTPS. If the production domain differs, update OAuth origins and `PUBLIC_BASE_URL`.
