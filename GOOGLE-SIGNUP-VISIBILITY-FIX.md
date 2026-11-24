# Google sign-up visibility fix

## What changed
- The official Google Identity Services **Sign up with Google** button is now placed immediately below the Customer sign-up introduction and above the name/mobile/email/password fields, rather than below the Create account button.
- The same layout is updated in both `login.html` and `src/pages/login.html`.
- The supplied public Google OAuth Web Client ID is used as a fallback when `GOOGLE_CLIENT_ID` is not set. A deployment environment variable can still override it.
- The Google ID token is still verified on the server, and Google-assisted sign-up still requires the customer to complete their mobile number, password and consent.

## Deployment
1. Deploy the four modified files in this patch, preserving their paths.
2. Set `GOOGLE_CLIENT_ID=1098334157600-mj14ts4c4tt4at4s19bnr1se8tlkne3h.apps.googleusercontent.com` in production if you prefer explicit configuration. No Google Client Secret is required for this Google Identity Services ID-token flow.
3. In Google Cloud Console, ensure `https://www.sobhakrita.com` is listed under the OAuth client's **Authorized JavaScript origins** (and add the exact production origin used by the site if different).
4. Restart/redeploy the Node.js service and hard-refresh the browser (Ctrl+Shift+R). The script URL version was bumped to avoid a stale cached auth script.

No database migration is required for this UI/configuration correction.
