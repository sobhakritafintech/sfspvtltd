# Production release cleanup report

## Included

- Public HTML pages, portal UI, runtime JavaScript/CSS/images and banner assets.
- Node.js backend and services: `server.js`, `node-api.js`, `node-admin.js`, `config.js`, `logger.js`, `sobhi-customer.js`, `services/notification-service.js`.
- `package.json`, `package-lock.json`, and sanitized `.env.example`.
- Exactly one SQL file: `godaddy_complete.sql`.
- Project inventory, compatibility, database audit, code changes, deployment, post-deployment and rollback documentation.
- Private-storage directory placeholders only.

## Excluded

- `.env` and all other real `.env*` files.
- `node_modules`, `.git`, temporary build files and generated artifacts.
- Original separate SQL files; their final schema/data have been consolidated into `godaddy_complete.sql`.
- Actual private document binaries, which were not present in the uploaded ZIP and must be recovered from the source server/storage backup.

## Validation

- All 14 JavaScript files passed `node --check` after changes.
- Three inline JavaScript blocks found in 58 HTML files passed syntax checks.
- SQL static inventory: 59 tables, 95 foreign keys, 26 INSERT statements and 206 export rows.
- MySQL import and GoDaddy runtime tests were not performed because no target database/hosting account or local MySQL server was available.
- `npm ci` did not complete before the execution timeout; rerun during deployment.
