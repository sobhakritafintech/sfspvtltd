# Authentication security update

Current authentication uses customer/employee password sign-in, 3-failure persistent account lockout, email-only password recovery, and customer-only Google sign-in plus passwordless Google sign-up. WhatsApp/SMS automated delivery has been retired.

Google sign-up uses the verified Google profile name and email to create a customer account immediately; no mobile number or local password is required. A Google-only customer may add a mobile number later and may establish a local password through the existing verified email password-reset flow. Google cannot grant employee or administrator access.

For Google Cloud origins, environment variables, legal URLs, database migrations, and deployment/testing checklist, follow `GOOGLE-SIGNIN-EMAIL-ONLY-DEPLOYMENT.md` and `GOOGLE-PASSWORDLESS-SIGNUP-AND-ICON-UX.md`.

Do not configure or deploy Google client secrets, Twilio credentials, SMS webhook secrets, Meta WhatsApp tokens, Facebook Login credentials, or Facebook Login SDKs for this release.
