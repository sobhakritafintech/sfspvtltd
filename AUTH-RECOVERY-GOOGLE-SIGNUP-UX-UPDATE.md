# Authentication UX update — current Google-only flow

This document is retained as a project change note. The current implementation supersedes the earlier Google-assisted sign-up flow that pre-filled name/email but still asked for mobile and password.

The current Google sign-up flow validates the Google ID token server-side, creates a customer account with the verified Google name and email, leaves mobile/password empty, creates a customer session, and redirects to `/portal/customer.html`. A customer can later add a mobile number and optionally establish a password through verified email password recovery.

Google sign-in and sign-up are shown only for customers. Employees and administrators remain password-only. The current visual treatment uses a premium icon-led Google tile below the relevant form.

For deployment, migrations and environment settings, see `GOOGLE-PASSWORDLESS-SIGNUP-AND-ICON-UX.md`.
