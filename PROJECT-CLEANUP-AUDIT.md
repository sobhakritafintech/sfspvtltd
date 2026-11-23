# Project folder cleanup audit

Audit basis: the latest supplied project archive containing the Document Library route fix and reference-matched organisation chart. This is a source-tree cleanup, not a rewrite.

## Removed from the project

- `.mcp.json` — zero-byte file with no configuration content or consumers.
- `Modelfile` — standalone local-model configuration (`deepseek-coder:6.7b`), not referenced by the website, Node application, scripts, or build process.
- `email-test/` — isolated package stub with no `index.js`, no useful test implementation, a placeholder `npm test` that always exits with failure, and no project references. SMTP utilities used by the actual app remain under `tools/` and `server.js` / `node-api.js`.
- `portal/setup-admin.html` — obsolete public bootstrap form; it called `/api/initial-admin.php`, which is not part of the Node application flow. The repository's documented first-admin path is the trusted-terminal `node-admin.js` command.
- `api/initial-admin.php` — obsolete PHP CLI bootstrap counterpart to the removed form; the active documented setup utility is `node-admin.js`.
- `assets/img/disbursal-hand-rupee.svg` — no references in pages, scripts, styles, configuration, or build inputs.
- Unreferenced alternate partner artwork: `resources/partners/Axis_Bank_logo.svg`, `aditya-birla-capital.svg`, `canara-bank.jpg`, `idfcfirst-bank-in-logo.png`, `Yes_Bank_Logo.png`, `idfcfirst-bank-in-logo.jpg`, `truehome-finance.svg`, and `chola.jpg`. These are not used by the live page markup. The partner-mark generator remains available to recreate generated text placeholders when needed.
- `node_modules/` — generated, ignored dependency installation output. `package.json` and `package-lock.json` remain; install on the target Windows machine with `npm ci` (or `npm install` if the lockfile must be refreshed).

## Preserved intentionally

- `portal/portal.js.before-session-debug.bak` — retained as a potentially valuable manual recovery copy; backups are not treated as disposable orphans.
- `src/pages/` and `src/partials/` alongside root HTML pages — intentional source/build-output pairs. `build.ps1` explicitly reads the `src` tree and generates root-level pages.
- `tests/`, including Python helper tests not included in the npm script — retained as regression and diagnostic assets.
- `database/` migrations and schema files — retained because they describe installation and upgrade paths and must not be deleted merely because not every migration is imported by application code.
- `api/` PHP compatibility files other than the obsolete initial-admin endpoint — retained because the repository contains PHP compatibility checks and historical deployment documentation; not assumed to be orphaned solely because the Node static server blocks direct PHP requests.
- `resources/brand/source-logo-flat.jpg` and `source-logo-glossy.jpg` — retained as source/master brand artwork even though the glossy variant is not referenced by runtime markup.
- `public/banners/*/.gitkeep` — retained to preserve the banner directory structure for future uploads.
- `private-storage/.htaccess` and `.gitkeep` — retained. No private uploaded files were present in the supplied archive. Do not replace the real private-storage directory on the live machine with this clean archive's placeholder-only directory.
- `.env.example`, `api/private-config.example.php`, and the supplied `api/private-config.php` remain. The supplied `api/private-config.php` contained environment-based defaults and no populated database password in this archive. Review the live machine's copy separately before deployment; never overwrite it with an archive copy.

## Validation performed

- `node --check` passed for every remaining `.js` file.
- `python3 tests/test-account-architecture.py` passed after removing the obsolete setup page.
- `python3 tests/test-submissions.py` passed.
- `npm test` ran through the preceding suites, then stopped at `tests/application-linked-actions.integration.test.js`: its mock rejects `SELECT email FROM employees WHERE id=?`, causing expected 201 vs actual 500. This is a test-fixture gap to fix; it is not evidence of a production database failure.
- A fresh `npm ci --ignore-scripts` attempt did not complete within the available execution window. The distributable intentionally excludes `node_modules`; install dependencies on Windows using the included lockfile.
- ZIP integrity was checked separately after packaging.

## Not removed / needs owner confirmation

The repository has legacy PHP API files and unused-looking master/partner assets. They were preserved where removal could affect compatibility, source artwork, or a documented generation workflow. A final production-host review is needed before deleting the broader PHP compatibility layer or any master artwork.
