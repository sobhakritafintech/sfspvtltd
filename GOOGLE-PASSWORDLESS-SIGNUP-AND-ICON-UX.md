# Sobhakrita Google-only customer authentication

## Included behavior
- Google is the only social authentication provider enabled. No Facebook Login SDK, credentials, endpoints, or database fields are added. Existing Facebook page links in the public website header are ordinary social links, not login providers.
- Customer sign-in and sign-up show a premium icon-led Google option below the respective password form. The Google mark is rendered by the official Google Identity Services button.
- Google sign-up verifies the Google ID token on the server, creates a customer record using the verified Google name and email, and signs the customer in immediately. No mobile number or local password is requested.
- Google does not expose a mobile number through the standard Identity Services profile. The phone field remains empty until the customer adds it to their profile.
- If a customer account already exists for the verified email, no duplicate is created; the customer is asked to use Google sign-in. Google sign-in matches the verified email to an existing active customer and links the Google subject if it is not already linked.
- Employee and administrator access remains separate and password-based. Google is customer-only.
- Existing email-only password recovery, OTP protections, legal pages, and login lockout behavior are preserved.

## Configuration
Keep this value in the local `.env` file and production deployment secrets:

```env
GOOGLE_CLIENT_ID=1098334157600-mj14ts4c4tt4at4s19bnr1se8tlkne3h.apps.googleusercontent.com
PUBLIC_BASE_URL=https://www.sobhakrita.com
```

No Google Client Secret is required for this Google Identity Services ID-token flow. Configure the OAuth web client in Google Cloud Console with these Authorized JavaScript origins:
- `http://localhost:3000` (local development)
- `https://www.sobhakrita.com` (production)

The API reads `GOOGLE_CLIENT_ID` from the process environment or local `.env` before initializing Google token validation.

## Database
For an existing database, apply these migrations in order if they have not already been applied:
1. `database/migration-google-signin-email-only.sql` — adds `google_sub` and `email_verified_at` to customers.
2. `database/migration-google-passwordless-signup.sql` — allows Google-created customer accounts to have a NULL phone and password hash.

The fresh-install schema already includes the required columns and nullable fields. Back up production before applying migrations.

## Deployment
1. Back up the production database.
2. Apply any outstanding migrations listed above. Do not rerun a migration if its changes are already present unless the SQL is confirmed safe for your MySQL version.
3. Copy the files from this patch into the project root, preserving folder paths.
4. Confirm `GOOGLE_CLIENT_ID` is present in the hosting environment.
5. Restart/redeploy the Node.js service.
6. Hard-refresh the login page (`Ctrl+Shift+R`).
7. Test Google sign-in with an existing active customer and Google sign-up with a new Google email. Also verify that an employee account cannot use Google authentication.

## Security notes
- The backend validates the Google JWT signature against Google's published keys and checks issuer, audience, expiry, issue time, verified email, and subject.
- A Google token is never trusted solely because the browser supplied it.
- Google sign-up is protected by same-origin validation and the database's unique email / Google-subject constraints.
- Google-only customers can add a mobile number later. They may also establish a local password through the existing verified email password-reset flow if they want password login.
