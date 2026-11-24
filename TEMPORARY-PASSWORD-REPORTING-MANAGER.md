# Temporary employee credentials — deployment notes

## New employee onboarding behavior

- HR no longer enters a temporary password in the Add Employee form.
- The API generates a unique, high-entropy temporary password for each new employee. It is stored only as a password hash.
- A reporting manager is required and must have an active account with a valid registered work email.
- The temporary credentials are emailed to that reporting manager. The email states that the employee account remains inactive until Managing Director approval and asks the manager to share the password through the company's approved secure channel.
- `must_change_password` is set when the employee record is created. The employee must change the temporary password at first sign-in after the account is approved and activated.
- If manager email delivery fails, the API returns the generated password to the HR form response once so HR can hand it to the reporting manager securely. The UI shows this fallback in the post-submit message. Do not paste it into tickets or chat.
- No database migration is required. The existing onboarding approval flow and password-hash schema are reused.

## Deployment

1. Back up the current project.
2. Replace application files with this ZIP while preserving the local `.env`, database, and `private-storage` contents.
3. Restart the Node.js server.
4. Test creating an employee with a reporting manager whose email is configured. Confirm the manager receives the credentials, the employee remains inactive pending MD approval, and the employee is forced to change the password after activation.
5. Test mail delivery failure and confirm HR receives the fallback credential only in the one-time success response.

No credentials are written to application logs or persisted in plaintext in the database.
