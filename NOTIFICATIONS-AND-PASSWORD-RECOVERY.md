# Email-only notifications and password recovery

Sobhakrita portal notifications and password recovery now use email only. SMS and WhatsApp provider delivery are not supported by the application. Public-site WhatsApp links, where present, are contact links and do not send automated notifications.

## Password recovery defaults
- Six-digit OTP validity: 300 seconds
- Email resend cooldown: 60 seconds
- Maximum email OTP sends: 5 per account in 24 hours
- Incorrect OTP attempts: 5
- Password-reset token validity: 600 seconds
- Resend limit per challenge: 4

Values are controlled in `config.js` under `security.passwordRecovery`.

## Required environment
```dotenv
SMTP_PASSWORD=<GoDaddy-mailbox-password>
OTP_HMAC_SECRET=<64-character-random-hex-secret>
PUBLIC_BASE_URL=https://www.sobhakrita.com
```
Generate the HMAC secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Keep it stable across deployments.

## Database
Apply the authentication migrations in order if they have not already been applied:
1. `database/migration-auth-notifications.sql`
2. `database/migration-auth-security-v2.sql`
3. `database/migration-google-signin-email-only.sql`
4. `database/migration-google-passwordless-signup.sql`

The Google sign-in migration adds the nullable Google subject, turns off legacy SMS/WhatsApp preferences, and retires pending legacy channel jobs. The Google passwordless migration makes customer phone and password hash nullable for accounts created with Google. Legacy enum columns and historical delivery rows are retained to avoid destructive data loss.

See `GOOGLE-SIGNIN-EMAIL-ONLY-DEPLOYMENT.md` for Google setup and deployment steps.
