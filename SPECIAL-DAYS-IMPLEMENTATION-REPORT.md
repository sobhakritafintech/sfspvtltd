# Special Days & Updates Banner — Current Implementation Report

## Current scope

- The active configuration contains exactly 33 user-requested occasions in `public/config/special-days.config.json`.
- Unrequested occasion entries and their unused banner folders have been removed, including Ambedkar Jayanti, Bathukamma and Eid-ul-Fitr.
- `public/banners/manifest.json` remains as a fallback for the banner engine.
- GoDaddy/Node.js and Node endpoints dynamically discover images in the `updates` folder and folders named by the active configuration.
- No manual manifest-generation script or scheduled job is required.

## Validation

Run `node tests/special-days.test.js` and `node --check public/js/special-days-engine.js`. Run `node --check server.js`. The automated test verifies the exact 33-slug allowlist, dates, matching image folders, fallback manifest integration, and shared-page integration.

## Date limitation

Dates are fixed recurring `MM-DD` values, not an automatic lunar calendar. Review movable Hindu and Islamic observance dates annually. The Sobhakrita anniversary is stored as `10-23` (23 October).
