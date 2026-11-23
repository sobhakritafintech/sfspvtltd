# Application Documents and Support Conversation UX Update

## Changes

- Removed the inline **Add a document** panel from application details.
- Added a **+ Document** action at the top-right of **Uploaded documents**.
- The action opens an accessible modal form with category, document name, file selection, validation, upload, cancel, close, backdrop-click, and Escape-key behavior.
- Kept the existing application-linked upload endpoint and 8 MB PDF/JPG/PNG client-side limit.
- Made support request rows and subject lines clickable; selecting a conversation opens the full request details, message history, reply form, and summary.
- Removed duplicate **Back to applications** and **Back to Support** controls from detail views so customer navigation uses the shared, styled **Back** control.
- Removed the extra customer **Back to dashboard** action from the request-created confirmation, where the shared Back control already exists.
- Improved Back button styling and added hover/focus states for support conversation rows.

## Validation

- `node --check portal/portal.js`
- `node tests/customer-portal-ux.test.js`
- `node tests/partner-logo-profile-menu.test.js`

Database-backed integration tests require project dependencies and a configured test database; they were not run as part of this UI-only change.
